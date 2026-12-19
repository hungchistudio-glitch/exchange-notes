import * as THREE from "three";

import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, growsOut } from "../skin/field";
import type { Animal } from "./creatures";
import { ball, eyeball, insideOf, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import { sheet, type Tint } from "./insectShape";

/* =========================================================
   What the water's four are made of (Chi, 2026-12-15: 水 海玻璃與冰). The
   goldfish, the jellyfish, the octopus and the axolotl share these and
   nothing else: each has a file of its own for its shape.

   A fish's scales (`koi`), glass the sea has rolled and ice (`seaGlass`,
   `ice`), a fin of silk between soft rays (`finFilm`, `veil`), clear jelly
   (`jelly`, `frill`), wet flesh with spots of colour in it (`slick`). What is
   drawn on each is worked out in realism/skin.ts; a fin, a bell or a frill is
   a sheet whose points say where on it they are (souls/insectShape.ts,
   `sheet`).
   ========================================================= */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothly = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// -------------------------------------------------------------- what it is of

export type Koi = { patch?: THREE.ColorRepresentation; /** How much of it is patched, 0..1, and which patching. */ much?: number; which?: number; glow?: THREE.ColorRepresentation; lit?: number; scale?: number };
/** A fish's coat: round scales lapped over one another down `flow`, or (`bare`) the smooth skin of its head. */
export function koi(colour: THREE.ColorRepresentation, o: Koi & { flow?: V3; bare?: boolean } = {}) {
  return real(phys(colour, { roughness: 0.25, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.05, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.6 }), {
    skin: { kind: "koi", scale: o.scale, tint: o.patch, pupil: [o.much ?? 0, o.which ?? 0], glow: o.glow, flow: o.flow ?? [0, -1, -0.2], ...(o.bare ? { bare: true } : {}) },
  });
}

/** Ice: clear, deep blue inside, cracked with white. `frost` 1 is glass the sea has rolled. */
export function ice(bright: THREE.ColorRepresentation, deep: THREE.ColorRepresentation, o: { frost?: number; lit?: number; scale?: number; flat?: boolean } = {}) {
  return real(phys(bright, { roughness: 0.07, clearcoat: 0.6, clearcoatRoughness: 0.1, flatShading: o.flat ?? true, envMapIntensity: 1.35, emissive: 0xffffff, emissiveIntensity: o.lit ?? 1 }), { skin: { kind: "ice", tint: deep, depth: o.frost ?? 0.12, scale: o.scale } });
}
export const seaGlass = (bright: THREE.ColorRepresentation, deep: THREE.ColorRepresentation, o: { lit?: number; scale?: number } = {}) => ice(bright, deep, { frost: 0.8, ...o });

/** What fins are of: their colours are in their points. `ray` the colour of their rays, `glow` the light along them. */
export function finFilm(o: { ray: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; clear?: number; lit?: number }) {
  return real(phys(0xffffff, { roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true, opacity: o.clear ?? 0.9, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "fin", tint: o.ray, glow: o.glow } });
}

/** Jelly, or water standing by itself: clear in the middle, bright at its edge. `foot` its colour toward its rim. `near`: only the side of it that is turned to the reader, for a skin seen through another: each layer that fills the screen costs as much as the last. */
export function jelly(colour: THREE.ColorRepresentation, foot: THREE.ColorRepresentation, o: { glow?: THREE.ColorRepresentation; clear?: number; lit?: number; near?: boolean } = {}) {
  return real(phys(colour, { roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: o.clear ?? 0.4, depthWrite: false, side: o.near ? THREE.FrontSide : THREE.DoubleSide, envMapIntensity: 0.75, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.9 }), { skin: { kind: "jelly", tint: foot, glow: o.glow } });
}

/** Wet, soft flesh. `spots` 0..1 how many sacs of colour are in it; `rings` how many rings of light, none of them where it is `bare`: a face. */
export function slick(colour: THREE.ColorRepresentation, o: { spot?: THREE.ColorRepresentation; spots?: number; rings?: number; glow?: THREE.ColorRepresentation; lit?: number; scale?: number; bare?: boolean } = {}) {
  return real(phys(colour, { roughness: 0.27, clearcoat: 0.9, clearcoatRoughness: 0.14, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "slick", tint: o.spot, pupil: [o.spots ?? 0, o.rings ?? 0], glow: o.glow, scale: o.scale, ...(o.bare ? { bare: true } : {}) } });
}

// ---------------------------------------------------------------------- fins

const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();

export type Veil = {
  /** Which way its first ray and its last one run. */
  from: V3;
  to: V3;
  /** How long its rays are, all alike or by where they stand across it (0..1). */
  length: number | ((u: number) => number);
  /** Its root line, if it has one: a dorsal fin's runs along the back. */
  root?: readonly [V3, V3];
  /** How far its edge has sunk, and which way, of its length: a long fin hangs. */
  fall?: V3;
  /** How deep its ruffles are and how many. */
  ruffle?: number;
  folds?: number;
  /** How far its middle is bowed out of its plane. */
  cup?: number;
  rays?: number;
  seed?: number;
  rows?: number;
  cols?: number;
  /** At its root, in the middle of it, at its edge. */
  colours: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation, THREE.ColorRepresentation];
};

/** A fin, its root at the origin: rays fanned from `from` to `to`, silk between them, ruffled toward its edge. */
export function veil(o: Veil, material: THREE.Material) {
  const from = new THREE.Vector3(...o.from).normalize(), to = new THREE.Vector3(...o.to).normalize();
  const out = from.clone().cross(to), n = (out.lengthSq() > 1e-5 ? out : new THREE.Vector3(0, 0, 1)).normalize();
  const [p, q] = o.root ?? [[0, 0, 0], [0, 0, 0]], fall = o.fall ?? [0, 0, 0], seed = o.seed ?? 0, ruffle = o.ruffle ?? 0.06, folds = o.folds ?? 3, cup = o.cup ?? 0;
  const long = typeof o.length === "function" ? o.length : () => o.length as number;
  const root = new THREE.Color(o.colours[0]), middle = new THREE.Color(o.colours[1]), edge = new THREE.Color(o.colours[2]);
  const colour: Tint = (t, _v, c) => { c.copy(root).lerp(middle, smoothly(0, 0.5, t)).lerp(edge, smoothly(0.45, 1, t)); };
  return mesh(sheet({
    rows: o.rows ?? 9, cols: o.cols ?? 16, picture: (o.rays ?? 11) / 100, seed, colour, out: [n.x, n.y, n.z],
    at: (t, v) => {
      const u = (v + 1) / 2, l = long(u);
      // Round the fan at an even turn, however wide it is.
      const angle = from.angleTo(to), s = Math.sin(angle) || 1;
      a3.copy(from).multiplyScalar(Math.sin((1 - u) * angle) / s).addScaledVector(b3.copy(to), Math.sin(u * angle) / s);
      if (angle < 1e-3) a3.copy(from);
      const r = t * l, w = Math.sin(v * Math.PI * folds + seed * 2.1) * ruffle * l * t ** 1.5 + cup * l * (1 - v * v) * Math.sin(t * Math.PI * 0.6);
      return [
        lerp(p[0], q[0], u) + a3.x * r + fall[0] * l * t * t + n.x * w,
        lerp(p[1], q[1], u) + a3.y * r + fall[1] * l * t * t + n.y * w,
        lerp(p[2], q[2], u) + a3.z * r + fall[2] * l * t * t + n.z * w,
      ];
    },
  }), material);
}

/** A ruffled ribbon down `points`, `wide` from edge to edge where it is widest: a jellyfish's arm. Its points wear `jelly`'s frill. */
export function frill(points: readonly V3[], wide: (t: number) => number, o: { ruffle?: number; folds?: number; twist?: number; seed?: number; rows?: number; cols?: number; colour?: THREE.ColorRepresentation; facing?: V3 }, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), face = new THREE.Vector3(...(o.facing ?? [0, 0, 1]));
  const seed = o.seed ?? 0, ruffle = o.ruffle ?? 0.5, folds = o.folds ?? 9, twist = o.twist ?? 0.6;
  const d = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  const g = sheet({
    rows: o.rows ?? 26, cols: o.cols ?? 4, picture: 2, seed, colour: o.colour ?? 0xffffff, out: [face.x, face.y, face.z],
    at: (t, v) => {
      curve.getPoint(t, p); curve.getTangent(t, d);
      side.crossVectors(d, face).normalize(); n.crossVectors(side, d).normalize();
      const a = Math.sin(t * 3 + seed) * twist, w = wide(t) * 0.5, x = v * w;
      // Its edges are longer than its middle: they fold.
      const fold = Math.sin(t * folds * Math.PI * 2 + seed * 3 + (v > 0 ? 1.3 : 0)) * ruffle * w * Math.abs(v) ** 1.6;
      const across = x * Math.cos(a) - fold * Math.sin(a), off = x * Math.sin(a) + fold * Math.cos(a);
      return [p.x + side.x * across + n.x * off, p.y + side.y * across + n.y * off, p.z + side.z * across + n.z * off];
    },
  });
  return mesh(g, material);
}

/** A band of clear water along `points`, full in its middle and drawn out to a drop at each end. */
export function stream(points: readonly V3[], r: number, material: THREE.Material, o: { segments?: number; around?: number; swell?: number } = {}) {
  const swell = o.swell ?? 0.25;
  const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => {
    // A drop at each end of it: round, with a neck behind it.
    const e = Math.min(t, 1 - t), full = smoothly(0, 0.16, e), drop = 0.5 * Math.exp(-(((e - 0.035) / 0.028) ** 2));
    return Math.max(1e-4, r * Math.sqrt(Math.min(1, e / 0.02)) * (0.3 + 0.7 * full + drop + swell * 0.4 * Math.sin(t * 23) * full));
  }, o.segments ?? 44, o.around ?? 8);
  g.deleteAttribute("uv");
  return mesh(g, material);
}

// -------------------------------------------------------------- what is on it

/** Where what these parts are made of is met, coming in from far out toward `to` along `way` (out of it): what is laid on it is put there. */
export function surfaceOf(parts: readonly THREE.Mesh[]) {
  const inside = insideOf(parts), n = new THREE.Vector3();
  return (to: V3, way: V3, far = 1.2, lift = 0): V3 => {
    n.set(...way).normalize();
    let d = far;
    const on = (x: number): V3 => [to[0] + n.x * x, to[1] + n.y * x, to[2] + n.z * x];
    while (d > -far && !inside(...on(d))) d -= 0.02 * far;
    for (let step = 0.01 * far; step > 0.0004; step /= 2) d += inside(...on(d)) ? step : -step;
    return on(d + lift);
  };
}

/** Turned so that its +Y runs along `up` and its +Z looks along `out`, as nearly as that allows. */
export function stood<T extends THREE.Object3D>(object: T, up: V3, out: V3): T {
  const y = new THREE.Vector3(...up).normalize(), z = new THREE.Vector3(...out), x = y.clone().cross(z).normalize();
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  return object;
}

/** A branching horn of ice or coral up +Y from the origin: a stem and its tines, each tapering, each bowed. */
export function antler(height: number, r: number, side: number, material: THREE.Material, o: { tines?: number; lean?: number; seed?: number; fine?: number } = {}) {
  const tines = o.tines ?? 3, lean = o.lean ?? 0.35, seed = o.seed ?? 0, around = o.fine ?? 6;
  const part = (points: readonly V3[], at: number, rows: number) => {
    const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => at * (1 - t * 0.9) * (1 + 0.14 * Math.sin(t * 17 + seed * 3)) * (1 + 0.35 * (1 - smoothly(0, 0.12, t))), rows, around);
    g.deleteAttribute("uv");
    return mesh(g, material);
  };
  const stem: V3[] = [[0, -0.04 * height, 0], [side * height * lean * 0.35, height * 0.32, -height * 0.05], [side * height * lean * 0.95, height * 0.68, -height * 0.14], [side * height * lean * 0.85, height, -height * 0.06]];
  const curve = new THREE.CatmullRomCurve3(stem.map(p => new THREE.Vector3(...p)), false, "centripetal");
  return group(part(stem, r, 10), ...Array.from({ length: tines }, (_, i) => {
    const t = 0.24 + (i / tines) * 0.56, p = curve.getPoint(t), l = height * (0.42 - t * 0.2), way = i % 2 ? 1 : -1;
    const e: V3 = [p.x + side * l * (way > 0 ? 0.75 : -0.35), p.y + l * 0.72, p.z + l * (way > 0 ? 0.12 : 0.42)];
    return part([[p.x, p.y, p.z], [lerp(p.x, e[0], 0.6) , lerp(p.y, e[1], 0.36), lerp(p.z, e[2], 0.6)], e], r * (0.72 - t * 0.35), 5);
  }));
}

/** The outline of a fin as a plate: narrow at its root (the origin's top), spread at its foot, its edge in scallops between `rays`. */
export function finOutline(length: number, top: number, foot: number, rays = 4): Array<readonly [number, number]> {
  const right: Array<readonly [number, number]> = [[top / 2, 0], [lerp(top, foot, 0.45) / 2, -length * 0.45], [foot / 2, -length * 0.84]];
  const along: Array<readonly [number, number]> = [];
  for (let i = 1; i < rays * 2; i += 1) {
    const u = i / (rays * 2), x = foot / 2 - u * foot, round = Math.cos((u - 0.5) * Math.PI);
    along.push([x, -length * (0.84 + round * 0.16 - (i % 2 ? 0 : 0.055))]);
  }
  return [...right, ...along, ...right.map(([x, y]) => [-x, y] as const).reverse()];
}

/**
 * A long fin all down a body, as a ribbon eel's: along `curve` from `span[0]`
 * to `span[1]` of it, its root `sunk` from the middle line, standing out along
 * `out`, as tall as `tall` says. `v` runs down the body, so its rays stand
 * across it.
 */
export function ridge(curve: THREE.Curve<THREE.Vector3>, o: {
  span: readonly [number, number]; out: (u: number, p: THREE.Vector3, along: THREE.Vector3) => V3; sunk: (u: number) => number; tall: (u: number) => number;
  lean?: number; ruffle?: number; folds?: number; rays?: number; seed?: number; rows?: number; cols?: number; colours: Veil["colours"];
}, material: THREE.Material) {
  const p = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3();
  const root = new THREE.Color(o.colours[0]), middle = new THREE.Color(o.colours[1]), edge = new THREE.Color(o.colours[2]);
  const place = (t: number, v: number): V3 => {
    const u = (v + 1) / 2, s = lerp(o.span[0], o.span[1], u), tall = o.tall(u);
    curve.getPointAt(s, p); curve.getTangentAt(s, d);
    n.set(...o.out(u, p, d)); n.addScaledVector(d, -n.dot(d)).normalize(); w.crossVectors(d, n);
    const fold = Math.sin(u * (o.folds ?? 12) * Math.PI * 2 + (o.seed ?? 0)) * (o.ruffle ?? 0.16) * tall * t ** 1.4, back = (o.lean ?? 0.5) * tall * t * t, up = o.sunk(u) + t * tall;
    return [p.x + n.x * up + d.x * back + w.x * fold, p.y + n.y * up + d.y * back + w.y * fold, p.z + n.z * up + d.z * back + w.z * fold];
  };
  curve.getPointAt(lerp(o.span[0], o.span[1], 0.5), p); curve.getTangentAt(lerp(o.span[0], o.span[1], 0.5), d);
  const way = new THREE.Vector3(...o.out(0.5, p, d)).cross(d);
  return mesh(sheet({
    rows: o.rows ?? 4, cols: o.cols ?? 72, picture: (o.rays ?? 60) / 100, seed: o.seed, at: place, out: [way.x, way.y, way.z],
    colour: (t, _v, c) => { c.copy(root).lerp(middle, smoothly(0, 0.5, t)).lerp(edge, smoothly(0.45, 1, t)); },
  }), material);
}

// ------------------------------------------------------------------ its face

export type Seat = {
  eyes: FoxEyes;
  /** Where each is, across and up, before it is brought to its head's surface, and how far it is turned out. */
  at: readonly [number, number];
  turn: number;
  /** What its head is of, the dark of a socket, its lids and what colour they would be without. */
  coat: THREE.Material;
  deep: THREE.Material;
  lid: THREE.Material;
  colour: THREE.ColorRepresentation;
  /** A ring round it, flat against its head: a goldfish's. */
  ring?: THREE.Material;
  /** How far it stands out, of its size. */
  proud?: number;
};

/**
 * The two glass eyes of an animal of the water, each on a low mound of its
 * own as far out as it takes for it to lie clear of its nose and its cheek,
 * in a socket cut for it.
 */
export function seatEyes(look: Animal, on: ReturnType<typeof surfaceOf>, o: Seat) {
  const s = o.eyes.size, { turn } = o;
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, way: V3 = [side * Math.sin(turn), 0.02, Math.cos(turn)], at = on([side * o.at[0], o.at[1], 0.1], way, 0.9);
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(one => { if (one instanceof THREE.Mesh) one.geometry.dispose(); }); }
    const around = Array.from({ length: 10 }, (_, n) => {
      const a = (n / 10) * Math.PI * 2, x = Math.cos(a) * s * 1.06, y = Math.sin(a) * s * 1.06;
      const p = on([at[0] + way[2] * x, at[1] + y, at[2] - way[0] * x], way, 0.6);
      return (p[0] - at[0]) * way[0] + (p[2] - at[2]) * way[2];
    });
    const mean = around.reduce((sum, d) => sum + d, 0) / around.length, lift = mean + (Math.max(...around) - mean) * 0.75;
    const sunk = s * (0.4 - (o.proud ?? 0)) - lift, from = (back: number): V3 => [at[0] - way[0] * back, at[1], at[2] - way[2] * back];
    const mound = ball(o.coat, from(sunk), [s * 1.24, s * 1.24, s * 0.66]);
    mound.rotation.y = side * turn;
    eye.position.set(...from(sunk));
    eye.rotation.y = side * turn;
    eye.add(eyeball(o.eyes, side, o.colour, o.lid));
    if (o.ring) {
      const ring = mesh(shapes.torus(s * 1.04, s * 0.075, 4, 26), o.ring, 0, 0, s * 0.46);
      ring.geometry.deleteAttribute("uv");
      ring.scale.z = 0.7;
      eye.add(ring);
    }
    const cut = carved(ball(o.deep, from(sunk - s * 0.5), [s * 0.95, s * 0.95, s * 0.75]));
    cut.rotation.y = side * turn;
    look.head.add(mound, cut);
  });
}

/** The line of a small mouth, its ends turned up, laid on a face: `front` says how far out that is. */
export function smile(front: (x: number, y: number) => number, line: THREE.Material, o: { y: number; wide: number; lift: number; thick: number; proud?: number }) {
  const on = (x: number, y: number): V3 => [x, y, front(x, y) + (o.proud ?? 0.004)], w = o.wide;
  return growsOut(stroke(line, [on(-w, o.y + o.lift * 0.74), on(-w * 0.56, o.y - o.lift * 0.06), on(0, o.y - o.lift * 0.26), on(w * 0.56, o.y - o.lift * 0.06), on(w, o.y + o.lift * 0.74)], o.thick, 12));
}

/** An animal with nothing on it yet but its frame: what it looked like before is taken off its head. */
export function bareHead(look: Animal) {
  for (const child of [...look.head.children]) if (child instanceof THREE.Mesh) { look.head.remove(child); child.geometry.dispose(); }
  return look;
}

/** An arm hung from a shoulder at the origin, a hand at its end closed on what it holds (about (0, -0.435, 0.15)): smooth, without a joint to be seen. */
export function softArm(main: THREE.Material, pale: THREE.Material, side: number, radii: readonly [number, number, number, number] = [0.072, 0.055, 0.043, 0.036]) {
  return [
    tube(main, [[0, 0, 0], [side * 0.055, -0.2, -0.02], [side * 0.015, -0.36, 0.085], [0, -0.425, 0.125]], radii, 14, 8),
    ball(main, [0, -0.43, 0.128], [0.04, 0.046, 0.034]),
    ...[0.022, -0.002, -0.026].map(y => tube(pale, [[side * -0.03, -0.43 + y, 0.13], [side * -0.032, -0.432 + y, 0.17], [side * 0.004, -0.435 + y, 0.182], [side * 0.026, -0.437 + y, 0.166]], [0.013, 0.0125, 0.012, 0.009], 7, 6)),
    tube(pale, [[side * 0.03, -0.405, 0.135], [side * 0.034, -0.4, 0.165], [side * 0.012, -0.402, 0.182]], [0.014, 0.013, 0.009], 6, 6),
  ];
}
