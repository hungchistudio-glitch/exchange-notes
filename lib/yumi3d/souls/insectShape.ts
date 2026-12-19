import * as THREE from "three";

import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, coatMaterial, growsOut } from "../skin/field";
import { animal, type Animal } from "./creatures";
import { ball, eyeball, frontOf, stroke, type FoxEyes, type V3 } from "./foxShape";

/* =========================================================
   Insects, sculpted (Chi, 2026-12-15: 我要細緻 · 黑漆甲殼描金線). The firefly
   is the first.

   What it was: balls, joined into one skin, their yellow and navy run
   together in stripes.

   What an insect is: plates. Each is a sheet of its own (`sheet`), bent as it
   grew: the two cases that close over its wings, the hood over its head, the
   rings of its tail lapped one over the next. They are lacquer, and what is
   drawn on them in gold is drawn by where on the plate a point is (`realRest`:
   x along, y across, z which picture; realism/skin.ts, "lacquer"), so a plate
   of two hundred triangles carries lines finer than any of them. Its wings
   are gauze with their veins drawn the same way. Its legs are jointed, a ring
   of gold at each joint; its feelers are strings of beads.

   The beetle's own frame: its head toward +Z, its back up (+Y), its tail
   toward -Z. A knight standing up is turned out of that (`upright`).
   ========================================================= */

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// -------------------------------------------------------------- what it is of

export type Lacquer = { gold?: THREE.ColorRepresentation; star?: THREE.ColorRepresentation; lit?: number };

/** Black lacquer over its body, gold dust sunk in it: the one skin of it (skin/). */
export const lacquerCoat = (colour: THREE.ColorRepresentation, o: Lacquer = {}) => coatMaterial(lacquer(colour, o));

/** The same where it is a part of its own: a leg, a lid. */
export function lacquer(colour: THREE.ColorRepresentation, o: Lacquer = {}) {
  return real(phys(colour, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.7 }), { skin: { kind: "lacquer", tint: o.gold, glow: o.star } });
}

/** Every plate it has: their colours are in their points, and so is what is drawn on them. */
export function plateMaterial(o: Lacquer = {}) {
  return real(phys(0xffffff, { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.15, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "lacquer", tint: o.gold, glow: o.star } });
}

/** A wing's: `film` the colour of its panes, `clear` how much of them is seen. */
export function gauzeMaterial(o: { film: THREE.ColorRepresentation; vein: THREE.ColorRepresentation; star: THREE.ColorRepresentation; clear?: number; lit?: number }) {
  return real(phys(o.film, { roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.1, transparent: true, opacity: o.clear ?? 0.3, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "gauze", tint: o.vein, glow: o.star } });
}

/** Flesh that is lit from inside: a firefly's tail, a paper lantern. `motes`: how many lights swim in it, 0..1. */
export function lampMaterial(colour: THREE.ColorRepresentation, deep: THREE.ColorRepresentation, o: { lit?: number; scale?: number; motes?: number } = {}) {
  return real(phys(colour, { roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.9 }), { skin: { kind: "lamp", tint: deep, scale: o.scale, depth: o.motes ?? 0 } });
}

// -------------------------------------------------------------------- plates

/** What is drawn on a plate (realism/skin.ts, "lacquer"). */
export const CASE = 1, HOOD = 2, PLAIN = 3;

export type Tint = (t: number, v: number, out: THREE.Color) => void;
const flat = (colour: THREE.ColorRepresentation): Tint => { const c = new THREE.Color(colour); return (_t, _v, out) => { out.copy(c); }; };

type Sheet = {
  rows: number;
  cols: number;
  /** Where the point `t` (0..1) along and `v` (-1..1) across is. */
  at: (t: number, v: number) => V3;
  /** Any way that is out of it, at its middle. */
  out: V3;
  colour?: THREE.ColorRepresentation | Tint;
  picture?: number;
  seed?: number;
  /** Its two sides are one: a ring. */
  closed?: boolean;
};

/** A sheet bent as `at` says. With a colour, its points carry it and where on the plate they are; without, neither (a lamp's). */
export function sheet(o: Sheet): THREE.BufferGeometry {
  const { rows, cols } = o, points: number[] = [], rest: number[] = [], colours: number[] = [], index: number[] = [];
  const tint = o.colour === undefined ? null : typeof o.colour === "function" ? o.colour : flat(o.colour);
  const c = new THREE.Color(), id = (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96, z = (o.picture ?? PLAIN) * 100 + id;
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
    const t = i / rows, v = (j / cols) * 2 - 1;
    points.push(...o.at(t, v));
    if (tint) { rest.push(t, v, z); tint(t, v, c); colours.push(c.r, c.g, c.b); }
    if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  if (tint) { g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3)); g.setAttribute("realRest", new THREE.Float32BufferAttribute(rest, 3)); }
  g.setIndex(index);
  g.computeVertexNormals();
  const normal = g.attributes.normal as THREE.BufferAttribute, middle = Math.floor(rows / 2) * (cols + 1) + Math.floor(cols / 2);
  if (normal.getX(middle) * o.out[0] + normal.getY(middle) * o.out[1] + normal.getZ(middle) * o.out[2] < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  if (o.closed) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= rows; i += 1) {
      const one = i * (cols + 1), two = one + cols;
      a.fromBufferAttribute(normal, one).add(b.fromBufferAttribute(normal, two)).normalize();
      normal.setXYZ(one, a.x, a.y, a.z);
      normal.setXYZ(two, a.x, a.y, a.z);
    }
  }
  return g;
}

/**
 * One of the two cases over its wings, its hinge at the origin, lying back
 * along -Z with its back up: half of a long barrel, its inner edge straight,
 * where the two meet, its outer one curled down round its flank.
 */
export function wingCase(o: { length: number; width: number; deep: number; side: number; colour: THREE.ColorRepresentation | Tint; seed?: number; rows?: number; cols?: number; wrap?: number }, material: THREE.Material) {
  const { length: l, width: w, deep: d, side } = o, wrap = o.wrap ?? 1.75;
  const full = (t: number) => (0.7 + 0.3 * smooth(0, 0.22, t)) * Math.sqrt(Math.max(0.0016, 1 - Math.max(0, (t - 0.5) / 0.5) ** 2.6));
  return mesh(sheet({
    rows: o.rows ?? 14, cols: o.cols ?? 8, picture: CASE, seed: o.seed, out: [side * 0.4, 1, 0], colour: o.colour,
    at: (t, v) => {
      const a = ((v + 1) / 2) * wrap, k = full(t), shoulder = 0.12 * Math.exp(-(((t - 0.1) / 0.09) ** 2)) * Math.exp(-(((v - 0.1) / 0.5) ** 2));
      return [side * w * k * Math.sin(a) * (1 + shoulder), d * ((0.25 + 0.75 * k) * Math.cos(a) * (1 + shoulder) - 0.16 * t * t), -t * l];
    },
  }), material);
}

/** A plate with its edge lined, `t` from its root down -Y, bowed round `bend` across and curled out by `lip` at its foot; its face to +Z. A skirt, a breastplate's band, a shoulder's. */
export function scute(o: { length: number; top: number; foot: number; bend?: number; lip?: number; colour: THREE.ColorRepresentation | Tint; seed?: number; rows?: number; cols?: number; point?: number }, material: THREE.Material) {
  const bend = o.bend ?? 0.3, lip = o.lip ?? 0.1;
  return mesh(sheet({
    rows: o.rows ?? 5, cols: o.cols ?? 6, picture: PLAIN, seed: o.seed, out: [0, 0, 1], colour: o.colour,
    at: (t, v) => {
      const half = lerp(o.top, o.foot, smooth(0, 1, t)) / 2, x = v * half;
      const down = t * o.length * (1 - (o.point ?? 0.16) * v * v);
      return [x, -down, -(x * x) / (2 * bend) + o.length * (0.16 * Math.sin(t * Math.PI) + lip * t * t - 0.22 * (1 - smooth(0, 0.3, t)))];
    },
  }), material);
}

export type Segments = {
  /** Its middle line, waist to tip, all in the plane x = 0. */
  spine: readonly V3[];
  radii: readonly number[];
  /** How many rings, and how many of the last are its lamp. */
  count: number;
  lamps: number;
  /** How flat it is, top to bottom. */
  flat?: number;
  colour: THREE.ColorRepresentation | Tint;
  around?: number;
};

/** An insect's tail: rings lapped each over the next, the last ones its lamp. `lamps` come apart, so that they can breathe. */
export function segments(o: Segments, plate: THREE.Material, lamp: THREE.Material): { whole: THREE.Group; lamps: THREE.Mesh[] } {
  const curve = new THREE.CatmullRomCurve3(o.spine.map(p => new THREE.Vector3(...p)), false, "centripetal"), around = o.around ?? 16, flatness = o.flat ?? 0.88;
  const radius = (s: number) => { const x = Math.min(1, Math.max(0, s)) * (o.radii.length - 1), i = Math.min(o.radii.length - 2, Math.floor(x)), f = x - i; return lerp(o.radii[i], o.radii[i + 1], f * f * (3 - 2 * f)); };
  const on = (s: number, r: number, v: number): V3 => {
    const u = Math.min(1, Math.max(0, s)), p = curve.getPoint(u), d = curve.getTangent(u), a = v * Math.PI;
    // Its own up, square to the way it runs: it never leaves its plane, so it never twists.
    const ux = 0, uy = -d.z, uz = d.y, n = Math.hypot(uy, uz) || 1;
    return [p.x + Math.sin(a) * r + ux, p.y + Math.cos(a) * r * flatness * (uy / n), p.z + Math.cos(a) * r * flatness * (uz / n)];
  };
  const lamps: THREE.Mesh[] = [], parts: THREE.Mesh[] = [];
  for (let i = 0; i < o.count; i += 1) {
    const from = i / o.count, long = 1 / o.count, last = i === o.count - 1, lit = i >= o.count - o.lamps;
    // Each comes out from under the one before and swells to its own lip, which turns in.
    const profile: ReadonlyArray<readonly [number, number]> = last
      ? [[-0.04, 0.9], [0.2, 1], [0.5, 0.97], [0.75, 0.82], [0.92, 0.5], [1, 0.02]]
      : [[-0.04, 0.9], [0.3, 1], [0.72, 1.05], [0.96, 1.04], [1.05, 0.92]];
    const g = sheet({
      rows: profile.length - 1, cols: around, closed: true, picture: PLAIN, seed: i + 3, colour: lit ? undefined : o.colour, out: [0, -(curve.getTangent(from + long / 2).z), curve.getTangent(from + long / 2).y],
      at: (t, v) => { const [s, k] = profile[Math.round(t * (profile.length - 1))]; return on(from + s * long, radius(last ? from + Math.min(0.4, s) * long : from + s * long) * k, v); },
    });
    const one = mesh(g, lit ? lamp : plate);
    (lit ? lamps : parts).push(one);
  }
  return { whole: group(...parts, ...lamps), lamps };
}

/** Its underside is paler than its back: a tint that runs from one to the other round a ring. */
export const twoTone = (back: THREE.ColorRepresentation, belly: THREE.ColorRepresentation, from = 0.55, to = 0.8): Tint => {
  const a = new THREE.Color(back), b = new THREE.Color(belly);
  return (_t, v, out) => { out.copy(a).lerp(b, smooth(from, to, Math.abs(v))); };
};

// --------------------------------------------------------------------- wings

/**
 * A wing of gauze, its root at the origin, spread along +X (its mirror for
 * `side` -1), its front edge up, its face to +Z. `wide` is how broad it is at
 * its broadest, `sweep` how far its tip is raised.
 */
export function gauzeWing(o: { span: number; wide: number; side: number; sweep?: number; seed?: number; bow?: number; rows?: number }, material: THREE.Material) {
  const { span: l, wide: w, side } = o, sweep = o.sweep ?? 0.12, bow = o.bow ?? 0.05, id = (((o.seed ?? 0) * 0.618 + 0.37) % 1) * 0.96;
  const front = (t: number) => l * (0.035 + sweep * t) + w * 0.2 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8;
  // More of its rows toward its tip, where its edge turns.
  const along = (s: number) => s + 0.16 * Math.sin(s * Math.PI) * s;
  // Round at its tip, drawn in to a stalk at its root.
  const across = (t: number) => w * (0.1 + 0.9 * smooth(0, 0.62, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.62) / 0.38) ** 2.4));
  const g = sheet({
    rows: o.rows ?? 16, cols: o.rows ? 4 : 6, colour: 0xffffff, out: [0, 0, 1],
    at: (s, v) => {
      const t = along(s), past = Math.max(0, (t - 0.62) / 0.38), top = front(t) - w * 0.46 * (1 - Math.sqrt(Math.max(0, 1 - past ** 2.4))), height = across(t), y = top - height * ((1 - v) / 2);
      // Not flat: bowed along it, and pleated a little from edge to edge as it opens.
      return [side * (t * l), y, -bow * l * t * t + Math.sin((v + 1) * Math.PI * 2.5) * 0.008 * l * smooth(0.05, 0.3, t) * (1 - t)];
    },
  });
  g.deleteAttribute("color");
  const rest = g.attributes.realRest as THREE.BufferAttribute;
  for (let i = 0; i < rest.count; i += 1) { rest.setX(i, along(rest.getX(i))); rest.setZ(i, id); }
  return mesh(g, material);
}

// --------------------------------------------------------------------- limbs

export type LimbMaterials = { shell: THREE.Material; joint: THREE.Material; claw: THREE.Material };
const part = (points: readonly V3[], radius: (t: number) => number, along: number, around: number, material: THREE.Material) => {
  const g = taperedTube(points.length === 2 ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1])) : new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), radius, along, around);
  g.deleteAttribute("uv");
  return mesh(g, material);
};
const bead = (at: V3, r: number, material: THREE.Material, fine = 7) => { const one = mesh(shapes.sphere(r, fine, fine - 2), material, ...at); one.geometry.deleteAttribute("uv"); return one; };

/**
 * A jointed leg through `points` (hip, knee, ankle, toe): a full thigh, a
 * slim shin with spurs, a foot of beads ending in two claws, a ring of metal
 * at each joint. `r` is its thigh's radius.
 */
export function insectLeg(points: readonly [V3, V3, V3, V3], r: number, m: LimbMaterials, o: { claws?: boolean; small?: boolean } = {}) {
  // Too small for its joints to be seen: one bent stalk.
  if (o.small) return group(part(points, t => r * (1 - t * 0.55), 8, 5, m.shell));
  const [hip, knee, ankle, toe] = points;
  const along = new THREE.Vector3(toe[0] - ankle[0], toe[1] - ankle[1], toe[2] - ankle[2]), long = along.length() || 1e-3;
  along.divideScalar(long);
  const aside = new THREE.Vector3(0, 1, 0).cross(along).normalize();
  if (aside.lengthSq() < 0.5) aside.set(1, 0, 0);
  const mid = (a: V3, b: V3, t: number, out = 0): V3 => [lerp(a[0], b[0], t) + out * (knee[0] - (hip[0] + ankle[0]) / 2), lerp(a[1], b[1], t) + out * (knee[1] - (hip[1] + ankle[1]) / 2), lerp(a[2], b[2], t) + out * (knee[2] - (hip[2] + ankle[2]) / 2)];
  return group(
    part([hip, mid(hip, knee, 0.5, 0.08), knee], t => r * (0.52 + 0.56 * Math.sin(t ** 0.8 * Math.PI)), 7, 7, m.shell),
    bead(knee, r * 0.7, m.joint, 6),
    part([knee, mid(knee, ankle, 0.5, 0.05), ankle], t => r * (0.4 + 0.2 * t + 0.1 * Math.sin(t * Math.PI)), 4, 6, m.shell),
    // Spurs at the foot of its shin.
    ...SIDES.map(s => {
      const root = mid(knee, ankle, 0.8);
      return part([root, [root[0] + aside.x * s * r * 1.1, root[1] + aside.y * s * r * 1.1 - r * 0.8, root[2] + aside.z * s * r * 1.1]], t => r * 0.2 * (1 - t * 0.95), 1, 4, m.joint);
    }),
    bead(ankle, r * 0.56, m.joint, 6),
    part([ankle, toe], t => r * (0.42 - t * 0.1) * (1 + 0.22 * Math.cos(t * Math.PI * 6)), 7, 5, m.shell),
    ...(o.claws === false ? [] : SIDES.map(s => {
      const on = (far: number, out: number, up: number): V3 => [toe[0] + along.x * far * r + aside.x * s * out * r, toe[1] + along.y * far * r + up * r, toe[2] + along.z * far * r + aside.z * s * out * r];
      return part([on(-0.1, 0.1, 0), on(0.8, 0.55, 0.1), on(1.3, 0.4, -0.55)], t => r * 0.24 * (1 - t * 0.93), 3, 4, m.claw);
    })),
  );
}

/** A feeler from the origin through `points`: a string of beads, its tip alight. `combs`: teeth down both sides of it, as a moth's. */
export function feeler(points: readonly V3[], r: number, m: { shell: THREE.Material; tip: THREE.Material }, o: { beads?: number; combs?: number; comb?: number } = {}) {
  const n = o.beads ?? 9, curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const stalk = taperedTube(curve, t => r * (1 - t * 0.45) * (0.8 + 0.34 * Math.sin(((t * n) % 1) * Math.PI) ** 0.7) * (t < 0.1 ? 1.5 - t * 5 : 1), n * 2, 5);
  stalk.deleteAttribute("uv");
  const end = points[points.length - 1], list: THREE.Object3D[] = [mesh(stalk, m.shell), bead(end, r * 1.5, m.tip)];
  const combs = o.combs ?? 0;
  if (combs) {
    // Laid in the plane it curves in, longest a third of the way up.
    const first = new THREE.Vector3(...points[0]), last = new THREE.Vector3(...end), bow = curve.getPoint(0.5).sub(first.clone().add(last).multiplyScalar(0.5));
    const face = bow.clone().cross(last.clone().sub(first)).normalize();
    for (let i = 0; i < combs; i += 1) {
      const t = 0.12 + (i / combs) * 0.84, p = curve.getPoint(t), d = curve.getTangent(t), long = (o.comb ?? r * 7) * Math.sin(Math.min(1, t * 0.86 + 0.2) * Math.PI) ** 0.6;
      const side = face.clone().cross(d).normalize();
      for (const s of SIDES) {
        const on = (far: number, up: number): V3 => [p.x + side.x * s * far + d.x * up, p.y + side.y * s * far + d.y * up, p.z + side.z * s * far + d.z * up];
        list.push(part([on(0, 0), on(long * 0.55, long * 0.22), on(long, long * 0.62)], k => r * 0.42 * (1 - k * 0.72), 3, 3, i % 3 === 2 ? m.tip : m.shell));
      }
    }
  }
  return group(...list);
}

// --------------------------------------------------------------------- head

export type InsectHeadLook = {
  coat: (colour: number) => THREE.Material;
  shell: THREE.Material;
  plate: THREE.Material;
  body: number;
  /** Its muzzle and the rings round its eyes. */
  face: number;
  eyes: FoxEyes;
  /** Its hood: at its middle, and at its rim. */
  hood: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation];
  /** 0 a young one, all eyes .. 1 grown. */
  grown: number;
  calm?: number;
  smile: THREE.Material;
  cheek?: THREE.Material;
};
export type InsectHead = { look: Animal; lips: V3; face: (x: number, y: number) => number; /** Where its feelers grow, its left one's. */ brow: V3; /** On its hood: `t` from its middle to its rim, `v` round it from its brow. */ hood: (t: number, v: number) => V3 };

/** A firefly's head: great eyes at its sides, a small face between them, and over it the hood its kind tuck it under. */
export function insectHeadShape(o: InsectHeadLook): InsectHead {
  const { grown: k } = o;
  const look = animal({ fur: o.body, pale: o.face, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }
  const main = o.coat(o.body), pale = o.coat(o.face);
  const s = o.eyes.size, ex = lerp(0.235, 0.225, k), ey = lerp(0.0, 0.03, k);
  const skull = [
    ball(main, [0, 0.05, -0.05], [0.415, lerp(0.39, 0.36, k), 0.4]),
    ball(main, [0, 0.1, 0.16], [0.24, 0.22, 0.24]),
    // Its eyes stand out from it, as an insect's do.
    ...SIDES.map(side => ball(main, [side * ex, ey, 0.17], [s * 1.36, s * 1.34, 0.2])),
    ball(main, [0, -0.15, 0.14], [0.215, 0.185, 0.25]),
    ball(pale, [0, lerp(-0.17, -0.18, k), lerp(0.29, 0.31, k)], [lerp(0.125, 0.12, k), 0.095, 0.115]),
  ];
  head.add(...skull);
  const front = frontOf(skull), ez = front(ex, ey) - s * 0.78, socket = o.coat(0x05070c);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1;
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(one => { if (one instanceof THREE.Mesh) one.geometry.dispose(); }); }
    eye.position.set(side * ex, ey, ez);
    eye.rotation.y = side * 0.34;
    eye.add(eyeball(o.eyes, side, o.body, o.shell));
    const cut = carved(ball(socket, [side * ex, ey - s * 0.02, ez + s * 0.66], [s * 0.92, s * (0.74 - o.eyes.lid * 0.5), s * 0.98]));
    cut.rotation.set(0, side * 0.34, side * o.eyes.slant);
    head.add(cut);
  });
  // A small mouth that turns up by itself.
  const on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.006], my = lerp(-0.165, -0.175, k);
  head.add(growsOut(stroke(o.smile, [on(-0.062, my + 0.018), on(-0.032, my - 0.006), on(0, my - 0.012), on(0.032, my - 0.006), on(0.062, my + 0.018)], 0.0075, 10)));
  if (o.cheek) for (const side of SIDES) {
    const spot = ball(o.cheek, [side * 0.235, -0.185, front(side * 0.235, -0.185) - 0.012], [0.05, 0.034, 0.024]);
    spot.geometry.deleteAttribute("uv");
    spot.rotation.y = side * 0.75;
    head.add(growsOut(spot));
  }
  /* The hood: a dome laid back over its crown, its rim turned up all round, a
     peak over its brow. `v` goes round it from the back (-1) by its right, its
     brow (0) and its left to the back again. */
  const lean = -0.47, R: V3 = [lerp(0.5, 0.485, k), lerp(0.465, 0.44, k), lerp(0.51, 0.52, k)];
  const hood = (t: number, v: number): V3 => {
    const a = v * Math.PI, peak = 0.16 * Math.exp(-((a / 0.42) ** 2));
    const polar = t * (1.42 + peak - 0.1 * Math.cos(a)), flare = 1 + 0.16 * smooth(0.72, 1, t) ** 1.5;
    const x = Math.sin(a) * Math.sin(polar), y = Math.cos(polar), z = Math.cos(a) * Math.sin(polar);
    const c = Math.cos(lean), d = Math.sin(lean);
    return [x * R[0] * flare, 0.045 + (y * c - z * d) * R[1] * (1 + (flare - 1) * 0.6), -0.045 + (y * d + z * c) * R[2] * flare];
  };
  const middle = new THREE.Color(o.hood[0]), rim = new THREE.Color(o.hood[1]);
  head.add(growsOut(mesh(sheet({ rows: 8, cols: 24, closed: true, picture: HOOD, out: hood(0.5, 0), at: hood, colour: (t, _v, out) => { out.copy(middle).lerp(rim, smooth(0.45, 1, t)); } }), o.plate)));
  return { look, lips: [0, my - 0.02, front(0, my) - 0.02], face: front, brow: [0.1, 0.235, front(0.1, 0.235) - 0.01], hood };
}

/** Gold beads strung along a line, smallest at its ends. */
export function beads(points: readonly V3[], r: number, count: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  return group(...Array.from({ length: count }, (_, i) => { const t = (i + 0.5) / count, p = curve.getPoint(t); return bead([p.x, p.y, p.z], r * (0.55 + 0.45 * Math.sin(t * Math.PI)), material, 6); }));
}

export { bead };
