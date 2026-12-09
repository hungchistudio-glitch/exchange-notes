import * as THREE from "three";

import { isLivingPiece } from "@/lib/shop/livingPieces";

/* =========================================================
   Living pieces: shop pieces that move on Yumi (Chi, 2026-12-08)

   After the Living Specimens (livingSkins.ts), Chi asked for at least
   twenty-nine more pieces with life (生命感的飾品) and chose all of the
   thirty-nine put to her, with all three kinds of life:
   - 跟著 Yumi 的動作搖晃: a piece that hangs (a charm, a mouth piece, an
     earring) swings from the point it hangs by as she turns, floats and is
     dragged: a damped pendulum driven by how that point accelerates.
   - 自己一直在動: steam, flame, spinning, rocking, breathing, rippling,
     bubbles, sound rings, drips, sparkles, on a loop of their own.
   - 摸到或掃描時有反應: a finger on the piece, or the shop's scan ring
     passing over it as it goes on, gives it a nudge (a swing, a puff, a
     spin, a burst).
   They cost more for it (a migration, `*_yumi_shop_living_pieces.sql`).

   How a piece says what moves: its builder marks parts with
   `userData.life` (a `LifeMark`, below); the mount it hangs from is marked
   `userData.lifeHang` (outfit.ts). `bringPieceToLife` reads the marks once,
   when the piece is put on, adds the emitters' sprites (so the scan ring's
   clipping plane is adopted with the rest, dressScan.ts) and returns a
   handle the outfit rig ticks every frame.

   Smooth: transforms only, never a material a builder may share; emitters
   are small pools of sprites made once; nothing is allocated per frame.
   Reduced motion: everything holds still.
   ========================================================= */

type Axis = "x" | "y" | "z";
type Vec3 = readonly [number, number, number];

export type LifeMark =
  /** Turns round its own axis at `speed` radians a second. */
  | { kind: "spin"; axis: Axis; speed: number }
  /** Rocks about an axis, `amp` radians, `speed` cycles a second. */
  | { kind: "rock"; axis: Axis; amp: number; speed: number; phase?: number }
  /** Rises and falls `amp` model units. */
  | { kind: "bob"; amp: number; speed: number; phase?: number }
  /** Swells by `amp` of its size and back. */
  | { kind: "breathe"; amp: number; speed: number; phase?: number }
  /** A flame: jittering height and width. */
  | { kind: "flicker"; amp: number }
  /** A level meter's bar: its height jumps with a beat. */
  | { kind: "level"; speed: number; phase?: number }
  /** Cloth or water: its vertices ripple along `along`, moving across `across`. */
  | { kind: "ripple"; along: Axis; across: Axis; amp: number; waves: number; speed: number; from?: "min" | "max" }
  /** Something it gives off, at `at` in its own frame. */
  | { kind: "emit"; what: EmitKind; at: Vec3; size: number; colour: number; rate?: number };

export type EmitKind = "steam" | "bubbles" | "rings" | "sparkles" | "drip" | "mist";

export { isLivingPiece, LIVING_PIECE_IDS } from "@/lib/shop/livingPieces";

/** Marks a part; returns it, so a builder can mark as it builds. */
export function life<T extends THREE.Object3D>(object: T, ...marks: LifeMark[]): T {
  const own = (object.userData.life as LifeMark[] | undefined) ?? [];
  object.userData.life = [...own, ...marks];
  return object;
}

export type PieceLife = {
  /** Per frame: `seconds` on her clock, `dt` since the last frame. */
  update(seconds: number, dt: number, reducedMotion: boolean): void;
  /** A finger or the scan ring: 0..1. */
  nudge(strength: number): void;
  /** Its middle in world space, for a finger's ray (refreshed each update). */
  readonly centre: THREE.Vector3;
  /** A material of the piece, whose clipping plane is the scan ring's while it runs. */
  readonly probe: THREE.Material | null;
};

// ------------------------------------------------------------ the soft dot

/* A soft round dot for the emitters, made in memory (never on a page canvas:
   livingSkins.ts says why). Each emitter takes its own, so a piece's disposal
   (outfit.ts's disposeObject frees every texture it finds) frees only its own. */
function softDot(ring: boolean): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = ring
        ? Math.max(0, 1 - Math.abs(d - 0.78) / 0.14) * (d < 1 ? 1 : 0)
        : Math.pow(Math.max(0, 1 - d), 1.8);
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// ------------------------------------------------------------- emitters

type Mote = { sprite: THREE.Sprite; material: THREE.SpriteMaterial; born: number; seed: number };

const EMIT: Record<EmitKind, { count: number; life: number; every: number; blend: THREE.Blending; ring?: boolean; opacity: number }> = {
  steam: { count: 7, life: 2.4, every: 0.36, blend: THREE.NormalBlending, opacity: 0.38 },
  mist: { count: 8, life: 1.6, every: 0.9, blend: THREE.NormalBlending, opacity: 0.32 },
  bubbles: { count: 8, life: 1.7, every: 0.24, blend: THREE.NormalBlending, opacity: 0.75, ring: true },
  rings: { count: 4, life: 1.5, every: 0.5, blend: THREE.AdditiveBlending, opacity: 0.7, ring: true },
  sparkles: { count: 8, life: 1.1, every: 0.2, blend: THREE.AdditiveBlending, opacity: 0.9 },
  drip: { count: 2, life: 2.6, every: 1.9, blend: THREE.NormalBlending, opacity: 0.95 },
};

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 0.37) * 43758.5453;
  return s - Math.floor(s);
}

class Emitter {
  readonly holder = new THREE.Group();
  private readonly motes: Mote[] = [];
  private next = 0;
  private burst = 0;
  private count = 0;
  constructor(parent: THREE.Object3D, private readonly mark: Extract<LifeMark, { kind: "emit" }>) {
    const spec = EMIT[mark.what];
    const map = softDot(!!spec.ring);
    this.holder.position.set(...mark.at);
    this.holder.name = `life-emitter:${mark.what}`;
    for (let i = 0; i < spec.count; i += 1) {
      // A material each (one program for all), so each mote fades on its own.
      const material = new THREE.SpriteMaterial({
        map, color: mark.colour, transparent: true, depthWrite: false, blending: spec.blend, opacity: 0,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 4;
      this.holder.add(sprite);
      this.motes.push({ sprite, material, born: -1e9, seed: i + 1 });
    }
    parent.add(this.holder);
  }

  puff(strength: number) {
    this.burst = Math.min(4, this.burst + Math.ceil(strength * 4));
  }

  update(seconds: number, reduced: boolean) {
    const spec = EMIT[this.mark.what];
    const every = spec.every / (this.mark.rate ?? 1);
    if (reduced) {
      for (const m of this.motes) m.sprite.visible = false;
      return;
    }
    if (seconds >= this.next || this.burst > 0) {
      const m = this.motes[this.count % this.motes.length];
      this.count += 1;
      m.born = seconds;
      m.seed = this.count;
      if (this.burst > 0) this.burst -= 1;
      this.next = seconds + every * (0.7 + 0.6 * hash(this.count));
    }
    const s = this.mark.size;
    for (const m of this.motes) {
      const age = (seconds - m.born) / spec.life;
      if (age < 0 || age >= 1) { m.sprite.visible = false; continue; }
      const r1 = hash(m.seed), r2 = hash(m.seed * 1.7 + 3), r3 = hash(m.seed * 2.3 + 7);
      const sp = m.sprite;
      sp.visible = true;
      const fadeIn = Math.min(1, age * 6);
      // In quickly, out slowly; a drip holds until it falls.
      m.material.opacity = spec.opacity * fadeIn * (this.mark.what === "drip" ? 1 - Math.max(0, age - 0.8) * 5 : Math.pow(1 - age, 1.3));
      switch (this.mark.what) {
        case "steam": {
          // Rising and curling, widening as it thins.
          const curl = Math.sin(age * 5 + r1 * 6.28) * s * 0.9 * age;
          sp.position.set(curl + (r2 - 0.5) * s * 0.6, age * s * 5.5, (r3 - 0.5) * s * 0.5);
          sp.scale.setScalar(s * (0.7 + age * 2.2) * fadeIn);
          break;
        }
        case "mist": {
          // A puff out sideways that spreads and fades.
          const dir = r1 < 0.5 ? -1 : 1;
          sp.position.set(dir * age * s * 3.2, (r2 - 0.3) * age * s * 2, (r3 - 0.5) * s);
          sp.scale.setScalar(s * (0.6 + age * 2.6) * fadeIn);
          break;
        }
        case "bubbles": {
          // Up in a wobbling line, growing a little, and popping.
          const wob = Math.sin(age * 14 + r1 * 6.28) * s * 0.35;
          sp.position.set((r2 - 0.5) * s * 2.4 + wob, age * s * 6, (r3 - 0.5) * s * 1.2);
          sp.scale.setScalar(s * (0.45 + 0.5 * r3 + age * 0.4) * (age > 0.9 ? 1 + (age - 0.9) * 6 : 1));
          break;
        }
        case "rings": {
          // A ring of sound widening out from the source.
          sp.position.set(0, 0, 0);
          sp.scale.setScalar(s * (0.4 + age * 4));
          break;
        }
        case "sparkles": {
          const a = r1 * Math.PI * 2;
          const d = (0.4 + r2) * s * 2.4 * age;
          sp.position.set(Math.cos(a) * d, Math.sin(a) * d + age * s, (r3 - 0.5) * s);
          sp.scale.setScalar(s * (0.6 + r3 * 0.6) * Math.sin(Math.PI * Math.min(1, age * 1.2)));
          break;
        }
        case "drip": {
          // Swells at the lip, then falls.
          const hold = 0.55;
          const fall = Math.max(0, (age - hold) / (1 - hold));
          sp.position.set((r1 - 0.5) * s * 0.6, -fall * fall * s * 9, 0);
          const swell = Math.min(1, age / hold);
          sp.scale.set(s * (0.55 + 0.45 * swell), s * (0.55 + 0.45 * swell) * (1 + fall * 0.6), 1);
          break;
        }
      }
    }
  }
}

// ------------------------------------------------------------- ripples

/* Cloth and water ripple on the CPU: these meshes are small (a few hundred
   vertices), and a shader would mean a program of their own. The base
   positions are kept once; the geometry is the piece's own (each piece is
   built afresh, never shared between two). */
class Ripple {
  private readonly base: Float32Array;
  private readonly position: THREE.BufferAttribute;
  private readonly min: number;
  private readonly span: number;
  private readonly alongIndex: number;
  private readonly acrossIndex: number;
  constructor(mesh: THREE.Mesh, private readonly mark: Extract<LifeMark, { kind: "ripple" }>) {
    const geometry = mesh.geometry;
    this.position = geometry.attributes.position as THREE.BufferAttribute;
    this.base = Float32Array.from(this.position.array as ArrayLike<number>);
    this.alongIndex = "xyz".indexOf(mark.along);
    this.acrossIndex = "xyz".indexOf(mark.across);
    let lo = Infinity, hi = -Infinity;
    for (let i = this.alongIndex; i < this.base.length; i += 3) { lo = Math.min(lo, this.base[i]); hi = Math.max(hi, this.base[i]); }
    this.min = lo;
    this.span = Math.max(1e-6, hi - lo);
    this.position.setUsage(THREE.DynamicDrawUsage);
  }

  update(seconds: number, push: number, reduced: boolean) {
    const { amp, waves, speed } = this.mark;
    const array = this.position.array as Float32Array;
    if (reduced) {
      array.set(this.base);
      this.position.needsUpdate = true;
      return;
    }
    for (let i = 0; i < array.length; i += 3) {
      const t = (this.base[i + this.alongIndex] - this.min) / this.span;
      // `from`: the end it hangs by (held still), the low end unless it is said.
      const u = this.mark.from === "max" ? 1 - t : t;
      // Held still at the edge it hangs by, freest at the far edge.
      const free = u * u;
      const w = Math.sin(u * waves * Math.PI * 2 - seconds * speed * Math.PI * 2) * amp * (1 + push) * free;
      array[i] = this.base[i];
      array[i + 1] = this.base[i + 1];
      array[i + 2] = this.base[i + 2];
      array[i + this.acrossIndex] += w;
    }
    this.position.needsUpdate = true;
  }
}

// --------------------------------------------------------------- pendulum

/* A hanging piece swings from the point it hangs by: a damped pendulum
   whose pivot's acceleration (her turning, floating, being dragged) pushes
   it, about her frame's x (towards and away from the reader) and z (side to
   side). About one swing a second, settling in a few. */
const SWING_HZ = 1.15;
const SWING_DAMP = 2.4;
const SWING_LENGTH = 0.32;
const SWING_LIMIT = 0.55;

class Pendulum {
  private readonly base: THREE.Euler;
  private ax = 0; private az = 0; private vx = 0; private vz = 0;
  private readonly last = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly now = new THREE.Vector3();
  private readonly accel = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private started = false;
  constructor(private readonly node: THREE.Object3D) {
    this.base = node.rotation.clone();
  }

  kick(strength: number, seed: number) {
    this.vz += (hash(seed) < 0.5 ? -1 : 1) * strength * 3.2;
    this.vx += (hash(seed + 1) - 0.5) * strength * 2.2;
  }

  update(dt: number, reduced: boolean) {
    if (reduced) {
      this.node.rotation.copy(this.base);
      return;
    }
    const parent = this.node.parent;
    if (!parent) return;
    this.node.getWorldPosition(this.now);
    if (!this.started || dt <= 0) {
      this.last.copy(this.now);
      this.velocity.set(0, 0, 0);
      this.started = true;
      return;
    }
    const step = Math.min(dt, 1 / 20);
    // Acceleration: this frame's velocity less the last one's, over the step.
    const a = this.accel.copy(this.now).sub(this.last).divideScalar(step);
    a.sub(this.velocity).divideScalar(step);
    this.velocity.copy(this.now).sub(this.last).divideScalar(step);
    this.last.copy(this.now);
    // Into her frame, so side to side is her side to side whichever way she faces.
    parent.getWorldQuaternion(this.inverse).invert();
    a.applyQuaternion(this.inverse);
    a.clampLength(0, 40);
    const w2 = (SWING_HZ * Math.PI * 2) ** 2;
    // The pivot accelerating one way leaves the piece behind, the other.
    this.vz += (-w2 * this.az - SWING_DAMP * this.vz + (a.x / SWING_LENGTH) * 0.5) * step;
    this.vx += (-w2 * this.ax - SWING_DAMP * this.vx - (a.z / SWING_LENGTH) * 0.5) * step;
    this.az = THREE.MathUtils.clamp(this.az + this.vz * step, -SWING_LIMIT, SWING_LIMIT);
    this.ax = THREE.MathUtils.clamp(this.ax + this.vx * step, -SWING_LIMIT, SWING_LIMIT);
    this.node.rotation.set(this.base.x + this.ax, this.base.y, this.base.z + this.az);
  }
}

// ------------------------------------------------------------------ life

type Driven = { object: THREE.Object3D; mark: LifeMark; base: { position: THREE.Vector3; rotation: THREE.Euler; scale: THREE.Vector3 }; seed: number };

/**
 * Brings a piece to life, if it is one of the thirty-nine. `objects` are what
 * the outfit rig added for it. Emitters are added to the marked parts here.
 */
export function bringPieceToLife(id: string, objects: THREE.Object3D[]): PieceLife | null {
  if (!isLivingPiece(id)) return null;
  const driven: Driven[] = [];
  const emitters: Emitter[] = [];
  const ripples: Ripple[] = [];
  const pendulums: Pendulum[] = [];
  let probe: THREE.Material | null = null;
  let seed = 0;

  const marked: Array<{ object: THREE.Object3D; mark: LifeMark }> = [];
  for (const root of objects) {
    root.traverse(object => {
      if (object.userData.lifeHang) pendulums.push(new Pendulum(object));
      for (const mark of (object.userData.life as LifeMark[] | undefined) ?? []) marked.push({ object, mark });
      if (!probe && (object as THREE.Mesh).isMesh) {
        const material = (object as THREE.Mesh).material;
        probe = Array.isArray(material) ? material[0] ?? null : material ?? null;
      }
    });
  }
  for (const { object, mark } of marked) {
    seed += 1;
    if (mark.kind === "emit") emitters.push(new Emitter(object, mark));
    else if (mark.kind === "ripple" && (object as THREE.Mesh).isMesh) ripples.push(new Ripple(object as THREE.Mesh, mark));
    else driven.push({
      object, mark, seed,
      base: { position: object.position.clone(), rotation: object.rotation.clone(), scale: object.scale.clone() },
    });
  }

  const centre = new THREE.Vector3();
  const box = new THREE.Box3();
  let localCentre: THREE.Vector3 | null = null;
  let push = 0;
  let spinBoost = 0;
  let nudges = 0;

  return {
    centre,
    get probe() { return probe; },
    nudge(strength) {
      nudges += 1;
      push = Math.min(1.5, push + strength);
      spinBoost = Math.min(6, spinBoost + strength * 5);
      for (const p of pendulums) p.kick(strength, nudges);
      for (const e of emitters) e.puff(strength);
    },
    update(seconds, dt, reduced) {
      /* Its middle, measured once in the first object's own frame (bounds
         are dear to walk every frame), then carried by that frame. */
      const first = objects[0];
      if (first) {
        if (!localCentre) {
          first.updateWorldMatrix(true, true);
          box.makeEmpty();
          for (const o of objects) box.expandByObject(o, false);
          if (!box.isEmpty()) localCentre = first.worldToLocal(box.getCenter(new THREE.Vector3()));
        }
        if (localCentre) centre.copy(localCentre).applyMatrix4(first.matrixWorld);
      }
      push = Math.max(0, push - dt * 1.6);
      spinBoost = Math.max(0, spinBoost - dt * 4);
      for (const p of pendulums) p.update(dt, reduced);
      for (const e of emitters) e.update(seconds, reduced);
      for (const r of ripples) r.update(seconds, push, reduced);
      for (const d of driven) {
        const { object, mark, base } = d;
        if (reduced) {
          object.position.copy(base.position);
          object.rotation.copy(base.rotation);
          object.scale.copy(base.scale);
          continue;
        }
        const ph = (mark as { phase?: number }).phase ?? d.seed * 0.7;
        switch (mark.kind) {
          case "spin": {
            const extra = spinBoost * 0.6;
            object.rotation[mark.axis] += (mark.speed + Math.sign(mark.speed || 1) * extra) * dt;
            break;
          }
          case "rock":
            object.rotation[mark.axis] = base.rotation[mark.axis]
              + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push * 1.5);
            break;
          case "bob":
            object.position.y = base.position.y + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push);
            break;
          case "breathe": {
            const k = 1 + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push);
            object.scale.set(base.scale.x * k, base.scale.y * k, base.scale.z * k);
            break;
          }
          case "level": {
            const beat = Math.abs(Math.sin(seconds * mark.speed * Math.PI + ph)) * 0.6
              + Math.abs(Math.sin(seconds * mark.speed * 2.3 + ph * 1.7)) * 0.4;
            object.scale.y = base.scale.y * (0.2 + 0.8 * Math.min(1, beat + push * 0.5));
            break;
          }
          case "flicker": {
            const n = Math.sin(seconds * 13.1 + ph) * 0.5 + Math.sin(seconds * 7.3 + ph * 2) * 0.3 + Math.sin(seconds * 23.7) * 0.2;
            const k = 1 + n * mark.amp + push * 0.4;
            object.scale.set(base.scale.x * (1 - n * mark.amp * 0.4), base.scale.y * k, base.scale.z * (1 - n * mark.amp * 0.4));
            object.rotation.z = base.rotation.z + Math.sin(seconds * 3.1 + ph) * mark.amp * 0.6;
            break;
          }
        }
      }
    },
  };
}
