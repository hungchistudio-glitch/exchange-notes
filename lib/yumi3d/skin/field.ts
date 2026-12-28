import * as THREE from "three";

/* =========================================================
   The shapes a little one's skin is made of, as one distance field
   (Chi, 2026-12-13: 關節都沒做好，尾巴沒接好 · 一體成形皮膚).

   Every pet is still built from primitives in code: spheres, capsules,
   cones, lathes, the tubes of `limb()` and the `Tendril`s of its tails.
   Each one of them dressed in a coat (`isCoat`) becomes a shape here, its
   exact signed distance in the frame of the animal, and the shapes are
   joined by a smooth minimum: where two meet, the skin flows from one
   into the other with a fillet as big as the smaller of them, so a tail
   grows out of a body and an arm out of a shoulder, with no seam and no
   gap. `mesher.ts` draws the surface where the field is zero.

   Each shape remembers which part of the animal moves it (its bone, or
   two for a segment of a tail, shared along its length), and its colour,
   so the skin is coloured as the parts were and bends as they bend.
   ========================================================= */

export const enum Kind { Ellipsoid, Capsule, Cone, Lathe, Sweep, Torus, Box }

export type Shape = {
  kind: Kind;
  /** Animal frame → the shape's own frame (scale removed for an ellipsoid). */
  inv: Float64Array;
  /** A distance in the shape's frame times this is one in the animal's (its smallest scale). */
  unit: number;
  /** Its own numbers: radii, half heights, a segment's ends. */
  a: Float64Array;
  /** A lathe's profile, (r, y) pairs; a sweep's rings, (x, y, z, r) in the animal's frame. */
  profile?: Float64Array;
  /** Where it is, in the animal's frame. */
  box: THREE.Box3;
  /** Its characteristic radius, and the fillet it makes where it meets a bigger one. */
  size: number;
  k: number;
  /** Its bone, or a sweep's at each ring, shared by `t` along it. */
  bones: number[];
  /** Which way its fur lies, in the animal's frame (a sweep's runs down it, to its tip). */
  flow?: [number, number, number];
  /** Where its fur starts, in the animal's frame, instead of one way for all of it (`Lies`, a face's nose). */
  from?: [number, number, number];
  /** Of a ring whose fur lies along it (`Lies`): two of its own ways, x and y, in the animal's frame. */
  round?: [number, number, number, number, number, number];
  /** How long its fur is beside the rest's, where the part says (`Lies`) and not its material. */
  long?: number;
  /** Its colour, linear (r, g, b), or a sweep's at each ring. */
  colour: number[];
  /** A tube whose colour runs along it in a map (a striped tail): read at every point, not ring by ring. */
  paint?: THREE.MeshStandardMaterial;
  /** What part this came from, for the soul that still looks for it. */
  source: THREE.Mesh;
  /** Cut out of the rest instead of joined to it (`carved`): an ear's cup, an eye's socket, the line of a mouth. */
  carve?: boolean;
  /** Joined on after the cutting, so that it can grow in a cut (`growsIn`): the hair in an ear. */
  inCut?: boolean;
  /** A marking (`stained`): where it is the coat has its colour, and there is nothing else of it. */
  stain?: boolean;
  /** A fish's head: its skin has no scales (realism/skin.ts, `bare`). */
  bare?: boolean;
  /** What is cut out here has no hair in it (`Lies`): the hollow of a small animal's ear. */
  bald?: boolean;
  /** Of two tubes joined, one bare and one not (a lamb's leg in its wool, then below it): how bare each ring is, 0 or 1. */
  bares?: number[];
};

/**
 * How the fur of a small animal's part lies (souls/creatures.ts), said on the
 * mesh, in its own frame: away from a point of it (a face's from its nose, an
 * ear's from its root), one way, or along a ring (a fox wound round her neck);
 * how long, beside the rest's; and whether it is joined to what is beside it.
 */
export type Lies = { from?: readonly [number, number, number]; way?: readonly [number, number, number]; /** Along it, this way round (a torus only), and as much `way` as that. */ round?: 1 | -1; long?: number; /** It stands by itself: a paw over the edge of a hat, whose arm nobody sees. */ apart?: boolean; /** Of what is cut out (`carved`): there is no hair in it. */ bald?: boolean };
export function lying<T extends THREE.Mesh>(mesh: T, lies: Lies): T { mesh.userData.lies = lies; return mesh; }

/**
 * Marks a coat part as cut out of the skin rather than part of it (Chi,
 * 2026-12-15: 我要細緻). Its colour is the colour of the cut. Never drawn.
 */
export function carved<T extends THREE.Mesh>(mesh: T): T { mesh.userData.carve = true; return mesh; }

/** Marks a coat part as a marking: where it is, the coat is its colour (a chipmunk's stripes). Never drawn itself. */
export function stained<T extends THREE.Mesh>(mesh: T): T { mesh.userData.stain = true; return mesh; }

/** Marks a coat part as growing where something was cut out: it is joined on once everything is cut. */
export function growsIn<T extends THREE.Mesh>(mesh: T): T { mesh.userData.inCut = true; return mesh; }

/** A claw, a whisker, a long hair comes out of a coat: the fur does not give way to it, and it leaves no shadow round it. */
export function growsOut<T extends THREE.Object3D>(object: T): T { object.userData.growsOut = true; return object; }

/** How big a fillet is beside the smaller shape: nearly half of it. */
export const BLEND = 0.45;
/* Where a tail or a limb grows out of a body its fillet is wider, as a
   tail's root is thick with muscle: of the tube's radius at its root. */
const ROOT = 0.8;
/** How far along a tube (0..1) its root's fillet reaches. */
const ROOT_REACH = 0.3;


/* ---------------------------------------------------------------- distances

   Measured from one flat array (`compile`), STRIDE numbers a shape, so the
   hot loop reads numbers, never objects of many hidden classes: a skin is
   a few hundred thousand of these, and on a phone it has to be quick. */

export const STRIDE = 26;
// kind, k, unit, inv[12] (3..14), a[8] (15..22), profile offset, profile count, whether it is cut out (1), grows in a cut (2) or only stains (3)
const K = 0, BL = 1, UNIT = 2, INV = 3, A = 15, PO = 23, PN = 24, CUT = 25;

/** `bounds`: for a sweep's segment i (at its ring's place in `profiles`), the middle and radius of a sphere holding it. */
export type Program = { data: Float64Array; profiles: Float64Array; bounds: Float64Array };

export function compile(shapes: readonly Shape[]): Program {
  const data = new Float64Array(shapes.length * STRIDE);
  const profiles: number[] = [];
  shapes.forEach((s, i) => {
    const o = i * STRIDE;
    data[o + K] = s.kind; data[o + BL] = s.k; data[o + UNIT] = s.unit; data[o + CUT] = s.carve ? 1 : s.inCut ? 2 : s.stain ? 3 : 0;
    for (let n = 0; n < 12; n += 1) data[o + INV + n] = s.inv.length ? s.inv[[0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14][n]] : 0;
    for (let n = 0; n < Math.min(8, s.a.length); n += 1) data[o + A + n] = s.a[n];
    if (s.profile) { data[o + PO] = profiles.length; data[o + PN] = s.profile.length / (s.kind === Kind.Sweep ? 4 : 2); profiles.push(...s.profile); }
  });
  const bounds = new Float64Array(profiles.length);
  shapes.forEach((s, i) => {
    if (s.kind !== Kind.Sweep || !s.profile) return;
    const base = data[i * STRIDE + PO], n = s.profile.length / 4;
    for (let r = 0; r < n - 1; r += 1) {
      const q = base + r * 4;
      const ax = profiles[q], ay = profiles[q + 1], az = profiles[q + 2], bx = profiles[q + 4], by = profiles[q + 5], bz = profiles[q + 6];
      bounds[q] = (ax + bx) / 2; bounds[q + 1] = (ay + by) / 2; bounds[q + 2] = (az + bz) / 2;
      bounds[q + 3] = Math.hypot(bx - ax, by - ay, bz - az) / 2 + Math.max(profiles[q + 3], profiles[q + 7]);
    }
  });
  return { data, profiles: Float64Array.from(profiles), bounds };
}

const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return a < b ? a : b;
  const d = a - b;
  const h = k - (d < 0 ? -d : d);
  if (h <= 0) return a < b ? a : b;
  const u = h / k;
  return (a < b ? a : b) - u * u * k * 0.25;
};

/** The `t` (0..1) along a shape at the last point measured. */
export let along = 0;
/** The field at the last point measured as it was before anything was cut out of it. */
export let whole = 0;

/** One shape's distance at p (the animal's frame); `along` says how far along it. */
export function distance(p: Program, i: number, x: number, y: number, z: number): number {
  const d = p.data, o = i * STRIDE;
  const kind = d[o + K];
  along = 0;
  if (kind === Kind.Sweep) {
    // Round cones ring to ring (iq), the nearest of them: one tube, no swelling where they meet.
    const pr = p.profiles, base = d[o + PO], n = d[o + PN];
    let best = Infinity, bestT = 0;
    const bd = p.bounds;
    for (let i = 0; i < n - 1; i += 1) {
      const q = base + i * 4;
      // A segment whose whole sphere is further than the nearest found cannot be nearer.
      const mx = x - bd[q], my = y - bd[q + 1], mz = z - bd[q + 2];
      const far = Math.sqrt(mx * mx + my * my + mz * mz) - bd[q + 3];
      if (far > best) continue;
      const ax = pr[q], ay = pr[q + 1], az = pr[q + 2], r1 = pr[q + 3];
      const bax = pr[q + 4] - ax, bay = pr[q + 5] - ay, baz = pr[q + 6] - az, r2 = pr[q + 7];
      const pax = x - ax, pay = y - ay, paz = z - az;
      const l2 = bax * bax + bay * bay + baz * baz;
      let di: number, t: number;
      if (l2 < 1e-12) { di = Math.sqrt(pax * pax + pay * pay + paz * paz) - (r1 > r2 ? r1 : r2); t = 0; } else {
        const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
        const yv = pax * bax + pay * bay + paz * baz, zv = yv - l2;
        t = yv * il2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
        const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = zv * zv * l2;
        const k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(zv) * a2 * z2 > k) di = Math.sqrt(x2 + z2) * il2 - r2;
        else if (Math.sign(yv) * a2 * y2 < k) di = Math.sqrt(x2 + y2) * il2 - r1;
        else di = (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
      }
      if (di < best) { best = di; bestT = (i + t) / (n - 1); }
    }
    along = bestT;
    return best;
  }
  const lx = d[o + INV] * x + d[o + INV + 3] * y + d[o + INV + 6] * z + d[o + INV + 9];
  const ly = d[o + INV + 1] * x + d[o + INV + 4] * y + d[o + INV + 7] * z + d[o + INV + 10];
  const lz = d[o + INV + 2] * x + d[o + INV + 5] * y + d[o + INV + 8] * z + d[o + INV + 11];
  const unit = d[o + UNIT];
  if (kind === Kind.Ellipsoid) {
    const rx = d[o + A], ry = d[o + A + 1], rz = d[o + A + 2];
    const qx = lx / rx, qy = ly / ry, qz = lz / rz;
    const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    if (k0 < 1e-9) return -Math.min(rx, ry, rz);
    const wx = qx / rx, wy = qy / ry, wz = qz / rz;
    return (k0 * (k0 - 1)) / Math.sqrt(wx * wx + wy * wy + wz * wz);
  }
  if (kind === Kind.Capsule) {
    const r = d[o + A], h = d[o + A + 1];
    const c = ly < -h ? -h : ly > h ? h : ly;
    along = (c + h) / (2 * h || 1);
    const yy = ly - c;
    return (Math.sqrt(lx * lx + yy * yy + lz * lz) - r) * unit;
  }
  if (kind === Kind.Cone) {
    const r1 = d[o + A], r2 = d[o + A + 1], h = d[o + A + 2];
    const qx = Math.sqrt(lx * lx + lz * lz), qy = ly;
    const k2x = r2 - r1, k2y = 2 * h;
    const cax = qx - Math.min(qx, qy < 0 ? r1 : r2), cay = Math.abs(qy) - h;
    let t = ((r2 - qx) * k2x + (h - qy) * k2y) / (k2x * k2x + k2y * k2y);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cbx = qx - r2 + k2x * t, cby = qy - h + k2y * t;
    const sgn = cbx < 0 && cay < 0 ? -1 : 1;
    const c = qy < -h ? -h : qy > h ? h : qy;
    along = (c + h) / (2 * h || 1);
    return sgn * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) * unit;
  }
  if (kind === Kind.Lathe) {
    /* The profile turned about Y, closed by the axis: its polygon is the
       profile, then down the axis from its last height back to its first. */
    const pr = p.profiles, base = d[o + PO], n = d[o + PN];
    const qx = Math.sqrt(lx * lx + lz * lz), qy = ly;
    const count = n + 2;
    const firstY = pr[base + 1], lastY = pr[base + (n - 1) * 2 + 1];
    let best = Infinity, inside = false;
    let ax = pr[base], ay = firstY;
    for (let i = 1; i <= count; i += 1) {
      const j = i === count ? 0 : i;
      const bx = j < n ? pr[base + j * 2] : 0;
      const by = j < n ? pr[base + j * 2 + 1] : j === n ? lastY : firstY;
      const ex = bx - ax, ey = by - ay;
      const wx = qx - ax, wy = qy - ay;
      const ll = ex * ex + ey * ey;
      let t = ll > 0 ? (wx * ex + wy * ey) / ll : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = wx - ex * t, dy = wy - ey * t;
      const dd = dx * dx + dy * dy;
      if (dd < best) best = dd;
      if ((ay > qy) !== (by > qy) && qx < ax + ((qy - ay) * (bx - ax)) / (by - ay)) inside = !inside;
      ax = bx; ay = by;
    }
    along = (qy - firstY) / ((lastY - firstY) || 1);
    return (inside ? -1 : 1) * Math.sqrt(best) * unit;
  }
  if (kind === Kind.Torus) {
    const q = Math.sqrt(lx * lx + ly * ly) - d[o + A];
    return (Math.sqrt(q * q + lz * lz) - d[o + A + 1]) * unit;
  }
  const qx = Math.abs(lx) - d[o + A], qy = Math.abs(ly) - d[o + A + 1], qz = Math.abs(lz) - d[o + A + 2];
  const mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0, mz = qz > 0 ? qz : 0;
  return (Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0)) * unit;
}

/**
 * The whole skin's distance at p over the shapes listed (biggest first),
 * each one's own written into `each` and how far along it into `alongs`.
 */
export function field(p: Program, list: Int32Array, x: number, y: number, z: number, each?: Float64Array, alongs?: Float64Array) {
  let d = Infinity, cuts = 0, after = 0;
  const n = list.length, data = p.data;
  for (let i = 0; i < n; i += 1) {
    const s = list[i];
    const cut = data[s * STRIDE + CUT];
    if (cut !== 0) {
      if (cut === 1) cuts += 1; else if (cut === 2) after += 1;
      else if (each) { each[i] = distance(p, s, x, y, z); if (alongs) alongs[i] = along; }
      continue;
    }
    const di = distance(p, s, x, y, z);
    if (each) each[i] = di;
    if (alongs) alongs[i] = along;
    /* A tube fillets only where it grows out of the body: its fillet fades
       out over the first part of its length, so two legs side by side, or
       an arm hanging by a flank, stay apart rather than webbed together. */
    let k = data[s * STRIDE + BL];
    // (A neck the skin grew between a head and its body, A[0] = 1, fillets at both ends.)
    if (data[s * STRIDE + K] === Kind.Sweep && data[s * STRIDE + A] === 0) {
      const fade = 1 - along / ROOT_REACH;
      k = fade > 0 ? k * fade * fade : 0;
    }
    d = d === Infinity ? di : smin(d, di, k);
  }
  whole = d;
  // Then what is cut out of it, with an edge as soft as the cut is small. (`each` for a cut: how far off its wall.)
  for (let i = 0; cuts > 0 && i < n; i += 1) {
    const s = list[i];
    if (data[s * STRIDE + CUT] !== 1) continue;
    cuts -= 1;
    const di = -distance(p, s, x, y, z);
    if (each) each[i] = Math.abs(di);
    if (alongs) alongs[i] = along;
    d = d === Infinity ? 1 : -smin(-d, -di, data[s * STRIDE + BL]);
  }
  for (let i = 0; after > 0 && i < n; i += 1) {
    const s = list[i];
    if (data[s * STRIDE + CUT] !== 2) continue;
    after -= 1;
    const di = distance(p, s, x, y, z);
    if (each) each[i] = di;
    if (alongs) alongs[i] = along;
    d = d === Infinity ? di : smin(d, di, data[s * STRIDE + BL] * 0.35);
  }
  return d;
}

/* ---------------------------------------------------------------- shapes */

/** A material a little one's skin is made of: fur, wet skin, scales, feathers, a tail's colours. */
export function isCoat(material: THREE.Material | THREE.Material[]): material is THREE.MeshStandardMaterial {
  if (Array.isArray(material) || !(material instanceof THREE.MeshStandardMaterial)) return false;
  if (material.transparent || material.opacity < 1 || material.wireframe || material.side === THREE.BackSide) return false;
  if (material.userData.coat === true) return true;
  if (material.userData.coat === false) return false;
  const real = material.userData.real as { fur?: unknown; skin?: { kind?: string } } | undefined;
  if (!real) return false;
  if (real.fur) return true;
  const kind = real.skin?.kind;
  return kind === "wet" || kind === "scales" || kind === "feather" || kind === "plumage" || kind === "koi" || kind === "slick" || kind === "chroma" || kind === "hide" || kind === "night" || kind === "dragon" || kind === "fleece";
}

/** Marks a material as the skin (or, with `false`, as never part of it). */
export function coatMaterial<T extends THREE.Material>(material: T, coat = true): T {
  material.userData.coat = coat;
  return material;
}

/** Colour of a material, linear, at `t` along it where its map runs along its length (`along`, companions.ts). */
export function colourAt(material: THREE.MeshStandardMaterial, t: number, out: THREE.Color) {
  out.copy(material.color);
  const map = material.map as THREE.DataTexture | null;
  const image = map?.image as { data?: ArrayLike<number>; width?: number; height?: number } | undefined;
  if (image?.data && image.width === 1 && image.height) {
    const row = Math.max(0, Math.min(image.height - 1, Math.round(t * (image.height - 1))));
    const c = new THREE.Color().setRGB(image.data[row * 4] / 255, image.data[row * 4 + 1] / 255, image.data[row * 4 + 2] / 255, THREE.SRGBColorSpace);
    out.multiply(c);
  } else if (map) {
    // A picture we cannot read here: its colour, a little darker as a texture usually is.
    out.multiplyScalar(0.85);
  }
  return out;
}

export type SweepRing = readonly [number, number, number, number];

const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
const colour = new THREE.Color();

function frame(local: THREE.Matrix4, unscaled: boolean) {
  local.decompose(pos, quat, scl);
  const unit = Math.min(Math.abs(scl.x), Math.abs(scl.y), Math.abs(scl.z));
  const inv = unscaled ? m4.compose(pos, quat, new THREE.Vector3(1, 1, 1)).clone().invert() : local.clone().invert();
  return { inv: Float64Array.from(inv.elements), unit: unscaled ? 1 : unit, scale: scl.clone() };
}

function boxOf(local: THREE.Matrix4, min: THREE.Vector3, max: THREE.Vector3) {
  return new THREE.Box3(min, max).applyMatrix4(local);
}

/**
 * The shape a mesh is, in the animal's frame (`local`: mesh → animal), if it
 * is one the skin can take; null leaves it as it is, its own part.
 */
export function shapeOf(mesh: THREE.Mesh, local: THREE.Matrix4, bone: number): Shape | null {
  const g = mesh.geometry as THREE.BufferGeometry & { parameters?: Record<string, number> };
  const material = mesh.material as THREE.MeshStandardMaterial;
  colourAt(material, 0.5, colour);
  const base = { source: mesh, bones: [bone], colour: [colour.r, colour.g, colour.b] };
  const p = g.parameters ?? {};
  const full = (start: number | undefined, length: number | undefined, whole: number) => (start ?? 0) === 0 && (length ?? whole) >= whole - 1e-6;

  if (g instanceof THREE.SphereGeometry || g instanceof THREE.IcosahedronGeometry && p.detail >= 2) {
    if (g instanceof THREE.SphereGeometry && (!full(p.phiStart, p.phiLength, Math.PI * 2) || !full(p.thetaStart, p.thetaLength, Math.PI))) return null;
    const { inv, scale } = frame(local, true);
    const r = p.radius;
    const a = Float64Array.of(r * Math.abs(scale.x), r * Math.abs(scale.y), r * Math.abs(scale.z));
    const size = Math.min(a[0], a[1], a[2]);
    return { ...base, kind: Kind.Ellipsoid, inv, unit: 1, a, box: boxOf(local, new THREE.Vector3(-r, -r, -r), new THREE.Vector3(r, r, r)), size, k: size * BLEND };
  }
  if (g instanceof THREE.CapsuleGeometry) {
    const { inv, unit } = frame(local, false);
    const r = p.radius, h = p.height / 2;
    return { ...base, kind: Kind.Capsule, inv, unit, a: Float64Array.of(r, h), box: boxOf(local, new THREE.Vector3(-r, -h - r, -r), new THREE.Vector3(r, h + r, r)), size: r * unit, k: r * unit * BLEND };
  }
  if (g instanceof THREE.CylinderGeometry) {
    if (!full(p.thetaStart, p.thetaLength, Math.PI * 2) || p.openEnded || p.radialSegments < 8) return null;
    const { inv, unit } = frame(local, false);
    /* (A `ConeGeometry` calls its one radius by another name, so it has no size here and stays a part of its own. What should
       be one with its animal, an ear or a tail, is a cylinder drawn in to almost nothing: souls/creatures.ts.) */
    const r = Math.max(p.radiusTop, p.radiusBottom), h = p.height / 2;
    const size = ((p.radiusTop + p.radiusBottom) / 2) * unit;
    return { ...base, kind: Kind.Cone, inv, unit, a: Float64Array.of(p.radiusBottom, p.radiusTop, h), box: boxOf(local, new THREE.Vector3(-r, -h, -r), new THREE.Vector3(r, h, r)), size: Math.max(size, 0.4 * r * unit), k: size * BLEND };
  }
  if (g instanceof THREE.LatheGeometry) {
    const lp = g.parameters as unknown as { points: THREE.Vector2[]; phiStart: number; phiLength: number };
    if (!full(lp.phiStart, lp.phiLength, Math.PI * 2) || lp.points.length < 3) return null;
    const { inv, unit } = frame(local, false);
    const profile = Float64Array.from(lp.points.flatMap(v => [Math.max(0, v.x), v.y]));
    let r = 0, lo = Infinity, hi = -Infinity;
    for (const v of lp.points) { r = Math.max(r, v.x); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    return { ...base, kind: Kind.Lathe, inv, unit, a: new Float64Array(0), profile, box: boxOf(local, new THREE.Vector3(-r, lo, -r), new THREE.Vector3(r, hi, r)), size: r * unit * 0.7, k: r * unit * 0.7 * BLEND };
  }
  if (g instanceof THREE.TorusGeometry) {
    if ((p.arc ?? Math.PI * 2) < Math.PI * 2 - 1e-6) return null;
    const { inv, unit } = frame(local, false);
    const R = p.radius, r = p.tube;
    return { ...base, kind: Kind.Torus, inv, unit, a: Float64Array.of(R, r), box: boxOf(local, new THREE.Vector3(-R - r, -R - r, -r), new THREE.Vector3(R + r, R + r, r)), size: r * unit, k: r * unit * BLEND };
  }
  if (g instanceof THREE.BoxGeometry) {
    const { inv, unit } = frame(local, false);
    const a = Float64Array.of(p.width / 2, p.height / 2, p.depth / 2);
    const size = Math.min(a[0], a[1], a[2]) * unit;
    return { ...base, kind: Kind.Box, inv, unit, a, box: boxOf(local, new THREE.Vector3(-a[0], -a[1], -a[2]), new THREE.Vector3(a[0], a[1], a[2])), size, k: size * BLEND };
  }
  return null;
}

/**
 * A tube through rings (x, y, z, r) given in the mesh's own frame: a limb's
 * (`limb()`, kit.ts) or a tail's. A bone at each ring, or one for all.
 */
export function sweepOf(mesh: THREE.Mesh, local: THREE.Matrix4, rings: readonly SweepRing[], bones: readonly number[], ts?: readonly number[]): Shape | null {
  const material = mesh.material as THREE.MeshStandardMaterial;
  local.decompose(pos, quat, scl);
  const unit = Math.min(Math.abs(scl.x), Math.abs(scl.y), Math.abs(scl.z));
  const profile: number[] = [], colours: number[] = [];
  const box = new THREE.Box3(), point = new THREE.Vector3();
  rings.forEach(([x, y, z, r], i) => {
    point.set(x, y, z).applyMatrix4(local);
    profile.push(point.x, point.y, point.z, r * unit);
    box.expandByPoint(point.clone().addScalar(r * unit)).expandByPoint(point.clone().addScalar(-r * unit));
    colourAt(material, ts?.[i] ?? i / Math.max(1, rings.length - 1), colour);
    colours.push(colour.r, colour.g, colour.b);
  });
  if (rings.length < 2) return null;
  const radii = rings.map(r => r[3] * unit);
  const thickest = Math.max(...radii);
  const root = radii.slice(0, Math.max(1, Math.ceil(radii.length / 3))).reduce((a, b) => a + b, 0) / Math.max(1, Math.ceil(radii.length / 3));
  return {
    kind: Kind.Sweep, inv: new Float64Array(0), unit: 1, a: new Float64Array(0), profile: Float64Array.from(profile),
    box, size: Math.max(root, thickest * 0.6), k: root * ROOT,
    bones: rings.map((_, i) => bones[Math.min(i, bones.length - 1)]),
    colour: colours,
    paint: material.map ? material : undefined,
    source: mesh,
  };
}

/**
 * Tubes that go on where another ends (a limb in its fur, then its sock: one
 * mesh a coat, `limb()`) as one tube, so the joint between them is not a
 * fillet's bulge. Its colours change at the ring they share.
 */
export function joinSweeps(shapes: Shape[]): Shape[] {
  const out = [...shapes];
  for (let again = true; again; ) {
    again = false;
    for (const a of out) {
      if (a.kind !== Kind.Sweep || !a.profile) continue;
      const n = a.profile.length, bares = (s: Shape) => s.bares ?? new Array<number>(s.profile!.length / 4).fill(s.bare ? 1 : 0);
      const b = out.find(o => o !== a && o.kind === Kind.Sweep && o.profile
        && Math.hypot(o.profile[0] - a.profile![n - 4], o.profile[1] - a.profile![n - 3], o.profile[2] - a.profile![n - 2]) < 1e-5);
      if (!b || !b.profile) continue;
      if (a.bares || b.bares || !!a.bare !== !!b.bare) { a.bares = [...bares(a).slice(0, -1), ...bares(b)]; a.bare = undefined; }
      a.profile = Float64Array.from([...a.profile, ...b.profile.slice(4)]);
      a.bones = [...a.bones, ...b.bones.slice(1)];
      a.colour = [...a.colour.slice(0, -3), ...b.colour];
      a.paint = undefined;
      a.box = a.box.clone().union(b.box);
      out.splice(out.indexOf(b), 1);
      again = true;
      break;
    }
  }
  return out;
}

/**
 * A neck where a head floats over its body (a guardian's head above its
 * chest, built as two balls with air between them): a tube from inside the
 * body to inside the head, its lower ring on the body's bone and its upper on
 * the head's, so it bends as the head turns. Nothing where the head already
 * sits in the body, or is too far from it to be its neck.
 */
export function neckBetween(head: Shape, body: Shape): Shape | null {
  const program = compile([body]);
  const ch = head.box.getCenter(new THREE.Vector3());
  const cb = body.box.getCenter(new THREE.Vector3());
  const rh = head.size;
  const d = distance(program, 0, ch.x, ch.y, ch.z);
  const gap = d - rh;
  if (gap < -rh * 0.35 || gap > rh * 2.2) return null;
  // The nearest point of the body, walked from the head toward its middle.
  const way = cb.clone().sub(ch).normalize();
  const foot = ch.clone();
  for (let i = 0; i < 24; i += 1) {
    const step = distance(program, 0, foot.x, foot.y, foot.z);
    if (step < 1e-4) break;
    foot.addScaledVector(way, step);
  }
  const r = Math.min(rh * 0.48, body.size * 0.42);
  const low = foot.clone().addScaledVector(way, r * 0.6);
  const high = ch.clone().addScaledVector(way, -rh * 0.25);
  const box = new THREE.Box3().setFromPoints([low, high]).expandByScalar(r);
  return {
    kind: Kind.Sweep, inv: new Float64Array(0), unit: 1, a: Float64Array.of(1),
    profile: Float64Array.of(low.x, low.y, low.z, r, high.x, high.y, high.z, r * 0.92),
    box, size: r, k: r * ROOT,
    bones: [boneNear(body, foot), head.bones[0]],
    colour: [...body.colour.slice(0, 3), ...head.colour.slice(0, 3)],
    source: head.source,
  };
}

/** The bone of a shape nearest a point: a tube's ring's, any other's own. */
function boneNear(shape: Shape, p: THREE.Vector3) {
  if (shape.kind !== Kind.Sweep || !shape.profile) return shape.bones[0];
  let best = 0, nearest = Infinity;
  for (let i = 0; i < shape.profile.length / 4; i += 1) {
    const d = Math.hypot(shape.profile[i * 4] - p.x, shape.profile[i * 4 + 1] - p.y, shape.profile[i * 4 + 2] - p.z);
    if (d < nearest) { nearest = d; best = i; }
  }
  return shape.bones[Math.min(best, shape.bones.length - 1)];
}
