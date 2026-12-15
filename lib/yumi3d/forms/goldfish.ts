import * as THREE from "three";

import { buildGoldfishBowl } from "../companions";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { TAU } from "../souls/soul";
import { crystalGeometry, type FormPiece } from "./crystal";
import {
  at, beam, behindForm, besideForm, core, formLife, head, helm, horns, kitOf, markings, ringForm, shield, sized, turned,
  warrior, weapon, wings, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The goldfish's forms (Chi, 2026-12-12): 水鰭騎士 → 水晶龍魚.
   Easy and bright: it leaves its bowl, and the water goes with it.

     0 寶寶   in its glass bowl on her necklace (companions.ts)
     1 少年   長鰭金魚: its fins longer, their rays crystal, two small
              barbels, almond eyes
     2 成年   水帶金魚: out of the bowl and along her ring, a band of water
              round it, a core at its chest
     3 完全體 水鰭騎士: beside her, a fish's tail below, its fins a helm and
              a visor, a trident, a bubble for a shield, a fin on its back
     4 究極體 水晶龍魚: behind her, its body coiled into a ring of water,
              a dragon's horns and long barbels, its fins grown into wings
   ========================================================= */

const COLOURS: Colours = { body: 0xf26a22, pale: 0xffd2a8, dark: 0xc84a10, crystal: 0x9fe7ff, glow: 0x3fb8ff, core: 0xeefaff, iris: 0xffbf2a, wet: true };

/** Clear water, a little blue: the band that goes with it. */
const waterOf = () => phys(0xbfeaff, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.42, iridescence: 0.6, iridescenceIOR: 1.33, depthWrite: false });

/** A veil of a fin: the gold of its body thinned to silk, see-through. */
const filmOf = (k: Kit) => phys(new THREE.Color(k.c.body).lerp(new THREE.Color(k.c.pale), 0.35), {
  roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, iridescence: 0.3,
});

/**
 * A fan of fin from its root at the origin out along -X, `spread` either side,
 * its edge scalloped between crystal rays (Chi: 鰭條成水晶).
 */
function fan(k: Kit, film: THREE.Material, length: number, spread: number, rays = 7, forked = false) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  const edge = 18;
  for (let i = 0; i <= edge; i += 1) {
    const u = i / edge, a = Math.PI + (u - 0.5) * 2 * spread;
    // Scalloped between rays, and forked in the middle for a goldfish's tail.
    const scallop = 1 - 0.06 * Math.abs(Math.sin(u * rays * Math.PI)) - (forked ? 0.28 * Math.exp(-((u - 0.5) ** 2) / 0.008) : 0);
    shape.lineTo(Math.cos(a) * length * scallop, Math.sin(a) * length * scallop);
  }
  shape.lineTo(0, 0);
  const parts: THREE.Object3D[] = [mesh(new THREE.ShapeGeometry(shape, 2), film)];
  for (let i = 0; i < rays; i += 1) {
    const a = Math.PI + ((i + 0.5) / rays - 0.5) * 2 * spread * 0.92;
    const reach = length * (forked && Math.abs(i - (rays - 1) / 2) < 1 ? 0.72 : 0.94);
    parts.push(beam(k.clear, [0, 0, 0.002], [Math.cos(a) * reach, Math.sin(a) * reach, 0.002], 0.006));
    parts.push(at(turned(mesh(crystalGeometry(0.008, 0.05, 4), k.shell), 0, 0, a - Math.PI / 2), Math.cos(a) * reach, Math.sin(a) * reach, 0.003));
  }
  return group(...parts);
}

/** A barbel from the corner of its mouth (the origin), curling down and out, `length` long. */
function barbel(material: THREE.Material, side: number, length: number) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [side * length * 0.35, -length * 0.25, length * 0.15], [side * length * 0.7, -length * 0.55, length * 0.1], [side * length * 0.85, -length, -length * 0.05]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return mesh(taperedTube(curve, t => 0.016 * (1 - t * 0.75), 16, 6), material);
}

/** Its face: round and pouting, its gill covers lined, barbels at its mouth; `horned` a dragon's. */
function fishHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; barbels?: number; horned?: boolean; crest?: boolean } = {}): Head & { barbels: THREE.Object3D[] } {
  const barbels: THREE.Object3D[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.085, wet: true, wide: 1.15 }, {
    // A carp's: deep and long, running forward to its lips, its eyes out at the sides.
    skull: [0.98, 0.92, 1.16], snout: [{ at: [0, -0.08, 0.42], size: [0.3, 0.27, 0.34] }, { at: [0, -0.24, 0.26], size: [0.3, 0.2, 0.4], pale: true }], eyesAt: [0.33, 0.12],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.15, 0.74], mouthSize: 0.08,
    dress(look) {
      look.head.scale.set(1.05, 0.95, 1.1);
      // A pout of lips, pale.
      const lips = turned(mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 18), k.pale, 0, -0.15, 0.735), 0.15);
      // Its gill covers, a line of gold behind each cheek.
      const gills = [-1, 1].map(side => turned(mesh(new THREE.TorusGeometry(0.34, 0.012, 4, 16, 1.2), k.trim, side * 0.06, -0.02, 0.06), 0, side * 0.9, side > 0 ? -0.6 : Math.PI - 0.6));
      look.head.add(lips, ...gills);
      for (const side of [-1, 1]) {
        if (!o.barbels) continue;
        const one = at(barbel(k.pale, side, o.barbels), side * 0.12, -0.16, 0.68);
        barbels.push(one);
        look.head.add(one);
      }
      if (o.horned) horns(k, look.head, { at: [0.2, 0.36, -0.02], length: 0.42, curl: 0.35 });
      if (o.crest) {
        // Its dorsal fin grown into a crest along its crown.
        const crest = fan(k, filmOf(k), 0.34, 0.6, 7);
        crest.position.set(0, 0.42, -0.05);
        crest.rotation.set(0, Math.PI / 2, -Math.PI / 2 + 0.2);
        look.head.add(crest);
      }
    },
  });
  return { ...made, barbels };
}

// ------------------------------------------------------------- 1 少年

/* 長鰭金魚: its fins longer, their rays crystal, two small barbels, almond eyes. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const bowl = buildGoldfishBowl(({ swimmer, fish }) => {
    swimmer.scale.multiplyScalar(1.12);
    const iris = std(COLOURS.iris, 0, 0.2, { emissive: COLOURS.glow, emissiveIntensity: 0.35 });
    fish.traverse(part => {
      if (part.name === "fish-tail") {
        // Longer, its rays crystal.
        part.scale.set(1.35, 1.2, 1);
        part.add(...[-0.5, -0.2, 0.1, 0.4].map(a => beam(k.shell, [0, 0, 0.004], [-Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.004], 0.012)));
      } else if (part.name === "fish-dorsal") {
        part.scale.set(1.15, 1.35, 1);
      } else if (part.name === "fish-eye") {
        // Almond, with a light in it.
        part.scale.set(1.1, 0.78, 1);
        (part.children[0] as THREE.Mesh).material = iris;
      }
    });
    // Two small barbels at its mouth.
    fish.add(...[-1, 1].map(side => turned(at(barbel(k.pale, side, 0.16), 0.33, -0.06, side * 0.04), 0, side * 0.6 + Math.PI / 2, 0)));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(bowl);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水帶金魚: out of its bowl and along her ring, a band of water round it, a core at its chest. */
function buildRibbon(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const film = filmOf(k);
  const body = sized(mesh(new THREE.SphereGeometry(0.2, 26, 18), k.fur, -0.06, 0.19, 0), 1.45, 0.95, 0.8);
  const belly = sized(mesh(new THREE.SphereGeometry(0.18, 20, 12), k.pale, -0.02, 0.12, 0.05), 1.3, 0.6, 0.72);
  const face = fishHead(k, 0.36, [0.24, 0.22, 0.08], { barbels: 0.22 });
  const UP = [0.02, 0.05, 0.03] as const, DOWN = [0.04, -0.03, 0.05] as const;
  face.look.group.position.set(...UP);
  // Its veil of a tail, forked, twice as long as it is.
  const tail = fan(k, film, 0.5, 0.75, 9, true);
  tail.position.set(-0.34, 0.2, 0);
  const tailBack = fan(k, film, 0.42, 0.6, 7, true);
  tailBack.position.set(-0.32, 0.2, -0.04);
  const dorsal = fan(k, film, 0.26, 0.45, 6);
  dorsal.position.set(0.02, 0.36, 0);
  dorsal.rotation.z = -1.25;
  const fins = [-1, 1].map(side => {
    const one = fan(k, film, 0.16, 0.4, 5);
    one.position.set(0.08, 0.1, side * 0.13);
    one.rotation.set(side * 0.5, side * 0.4, 0.5);
    return one;
  });
  // The band of water it brought: two loops round it, turning.
  const water = waterOf();
  const band = group(turned(mesh(new THREE.TorusGeometry(0.44, 0.014, 6, 64), water), 1.25, 0.2), turned(mesh(new THREE.TorusGeometry(0.36, 0.009, 6, 56), water), 1.45, -0.4));
  band.position.set(-0.04, 0.2, 0);
  const drops = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU;
    return mesh(new THREE.SphereGeometry(0.018, 10, 8), water, Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44 * 0.3);
  });
  band.children[0].add(...drops);
  const heart = at(core(k, 0.03), 0.12, 0.13, 0.17);
  const lit = markings(k, [[-0.1, 0.24, 0.15, 0.12, 0.2], [-0.22, 0.2, 0.13, 0.1, 0.1]]);
  const front = group(tailBack, tail, body, belly, dorsal, ...fins, face.face, band, heart, ...lit);
  formLife(front, {
    seed: 101, head: face, up: UP, down: DOWN, tilt: 0.12, body,
    spin: [{ part: band, speed: 0.35, axis: "y" }],
    lights: [{ at: [0.12, 0.13, 0.22], colour: k.c.glow, size: 0.26, base: 0.55 }],
    more: piece => f => {
      // Its tail sweeps slowly, faster with joy; the fins scull.
      const sweep = Math.sin(f.t * (1.6 + f.joy * 4)) * (0.22 + f.joy * 0.25);
      piece.turn(tail, 0, sweep, 0);
      piece.turn(tailBack, 0, Math.sin(f.t * (1.6 + f.joy * 4) - 0.6) * 0.2, 0);
      fins.forEach((fin, i) => piece.turn(fin, 0, Math.sin(f.t * 3 + i * Math.PI) * 0.25, 0));
      face.barbels.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.3 + i) * 0.15, 0, 0));
    },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 水鰭騎士: beside her, a fish's tail, its fins a helm and visor, a trident, a bubble shield, a fin on its back. */
function buildFinKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const trident = weapon("trident", k);
  const bubble = shield("bubble", k, 0.27);
  const w = warrior(k, { lower: "fishtail", weapon: trident.object, shield: bubble, hands: k.fur, front: k.pale, softArms: true, limbMaterial: k.fur });
  const face = fishHead(k, 0.55, [w.neck[0], w.neck[1] - 0.06, w.neck[2]], { visor: true, barbels: 0.3, crest: true });
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("fin", k, { at: [w.back[0], w.back[1] + 0.05, w.back[2]], span: 0.62, spread: 0.1, back: 0.6 });
  // Its veil tail fanned at the end of the fish's tail, and fins at its elbows.
  const film = filmOf(k);
  const elbows = [w.swordArm, w.shieldArm].map((arm, i) => {
    const fin = fan(k, film, 0.18, 0.35, 5);
    fin.position.set(0, -0.2, -0.06);
    fin.rotation.set(0, i ? -0.4 : Math.PI + 0.4, Math.PI / 2 + 0.3);
    arm.add(fin);
    return fin;
  });
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 103, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: trident.object, limbs: w.limbs,
    wings: back.map(b => ({ ...b, amp: 0.1, speed: 0.6 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xc8f0ff, size: 0.4, base: 0.5 }],
    more: piece => f => {
      elbows.forEach((fin, i) => piece.turn(fin, 0, Math.sin(f.t * 2.4 + i) * 0.2, 0));
      face.barbels.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.3 + i) * 0.15, 0, 0));
    },
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 水晶龍魚: behind her, its body coiled into a ring of water, a dragon's horns and long barbels, fins grown into wings. */
function buildDragonFish(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "sea", tall: 0.9, chest: k.fur, ruff: k.pale, mane: false });
  const face = fishHead(k, 0.8, neck, { barbels: 0.62, horned: true, crest: true });
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // Its long body, carried on from its chest: down, and round behind it in a ring, its veil tail where the ring closes.
  const R = 1.08, MID = 0.28;
  const coilPoints = Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    if (t < 0.2) {
      const u = t / 0.2;
      return new THREE.Vector3(u * u * 0.18, 0.1 - u * 0.88, -u * 0.42);
    }
    const u = (t - 0.2) / 0.8, a = -Math.PI * 0.44 + u * TAU * 0.74;
    return new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R + MID, -0.44 - Math.sin(u * Math.PI) * 0.2);
  });
  const girth = (t: number) => 0.42 * (1 - t) ** 1.15 + 0.075;
  const coil = mesh(taperedTube(new THREE.CatmullRomCurve3(coilPoints), girth, 90, 14), k.fur);
  const film = filmOf(k);
  // Rooted inside the coil's end: set at its very tip, where the skin stops short, the tail hung off it in the air.
  const end = coilPoints[coilPoints.length - 3], before = coilPoints[coilPoints.length - 5];
  const tail = fan(k, film, 0.62, 0.8, 9, true);
  tail.position.copy(end);
  tail.rotation.z = Math.atan2(end.y - before.y, end.x - before.x) + Math.PI;
  // Crystal fins along the coil, and the ring of water it lies in.
  const ridge = Array.from({ length: 9 }, (_, i) => {
    const n = 11 + i * 3, p = coilPoints[n], off = girth(n / 39);
    const out = new THREE.Vector3(p.x, p.y - MID, 0).normalize();
    return at(turned(mesh(crystalGeometry(0.045, 0.26 - i * 0.014, 5), k.shell), 0, 0, Math.atan2(out.y, out.x) - Math.PI / 2), p.x + out.x * off, p.y + out.y * off, p.z);
  });
  const water = waterOf();
  const ring = group(mesh(new THREE.TorusGeometry(R + 0.22, 0.03, 8, 96), water), mesh(new THREE.TorusGeometry(R - 0.22, 0.018, 6, 80), water));
  ring.position.set(0, MID, -0.58);
  const span = wings("fin", k, { at: [0, 0.4, -0.25], span: 1.5, spread: 0.3, back: 0.3, tilt: 0.1 });
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(ring, coil, tail, ...ridge, ...span.map(s => s.pivot), body, heart, face.face);
  formLife(front, {
    seed: 107, head: face, up: UP, down: DOWN, body,
    wings: span.map(s => ({ ...s, amp: 0.12, speed: 0.45, joy: 0.3 })),
    spin: [{ part: ring, speed: 0.12, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xd8f4ff, size: 0.7, base: 0.85 }],
    more: piece => f => {
      piece.turn(tail, 0, Math.sin(f.t * (1.2 + f.joy * 3)) * 0.3, 0);
      face.barbels.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.9 + i) * 0.2, 0, Math.sin(f.t * 0.7 + i * 2) * 0.1));
    },
  });
  return behindForm(front);
}

export const GOLDFISH_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRibbon, 3: buildFinKnight, 4: buildDragonFish };
