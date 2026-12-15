import * as THREE from "three";

import { softDot } from "./souls/props";

/* =========================================================
   Ready to evolve (Chi, 2026-12-15: 該寵物應該保持尚未進化的樣子 · 點牠才進化)

   A little one that has had its words does not change by itself. On the
   home it keeps the form the reader knows, and waits: every couple of
   seconds it trembles, harder and harder, then holds its breath, while its
   element's light gathers at its feet and is drawn up into it. A tap on it
   starts its evolution (components/family/HomeFamily.tsx).

   The light is three draws: a pool at its feet, a breath of light round it
   and the specks coming in, one instanced mesh. It is not additive by day,
   where the page is pale and an added light is a white blob: the specks are
   the element's own colour (elements.ts, ELEMENT_DAY). Under reduced motion
   it does not tremble and nothing flies: the pool is lit, and that is all.
   ========================================================= */

/** What is waiting: which one, and its element's colours by day and by night. */
export type Ripe = { id: string; day: string; night: string };

/** Seconds from one tremble to the next, and how long one is. */
const EVERY = 2.5, LASTS = 1.5;
const SPECKS = 22;
const TAU = Math.PI * 2;

/** How hard it trembles now, 0..1: rising, then all at once still. */
export function tremor(t: number): number {
  const x = (((t % EVERY) + EVERY) % EVERY) / LASTS;
  if (x >= 1) return 0;
  return x * x * (x > 0.92 ? (1 - x) / 0.08 : 1);
}

const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
const turn = new THREE.Quaternion(), FORWARD = new THREE.Vector3(0, 0, 1);

/** Shakes `object`, `size` being about half of how big it is, as hard as `k`. */
export function shake(object: THREE.Object3D, t: number, k: number, size: number) {
  if (k <= 0) return;
  object.position.x += Math.sin(t * 61) * size * 0.045 * k;
  object.position.y += Math.abs(Math.sin(t * 47 + 1)) * size * 0.03 * k;
  object.quaternion.multiply(turn.setFromAxisAngle(FORWARD, Math.sin(t * 53 + 0.4) * 0.05 * k));
}

/** The light gathering at the feet of one that is ready, in her own frame. */
export class Gathering {
  readonly group = new THREE.Group();
  private readonly pool: THREE.Sprite;
  private readonly breath: THREE.Sprite;
  private readonly specks: THREE.InstancedMesh;
  private readonly day: THREE.Color;
  private readonly night: THREE.Color;
  private readonly seeds: ReadonlyArray<{ a: number; far: number; at: number; every: number; size: number }>;

  constructor(ripe: Ripe) {
    this.day = new THREE.Color(ripe.day);
    this.night = new THREE.Color(ripe.night);
    const light = () => new THREE.SpriteMaterial({ map: softDot(), color: ripe.day, transparent: true, opacity: 0, depthWrite: false });
    this.breath = new THREE.Sprite(light());
    this.pool = new THREE.Sprite(light());
    // Behind it, and the pool before what it stands on.
    this.breath.renderOrder = -1;
    this.pool.renderOrder = 3;
    this.specks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: ripe.day, transparent: true, opacity: 0.92, depthWrite: false }), SPECKS);
    this.specks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.specks.frustumCulled = false;
    this.specks.renderOrder = 4;
    this.group.name = "ripe-light";
    this.group.add(this.breath, this.pool, this.specks);
    this.seeds = Array.from({ length: SPECKS }, (_, i) => ({
      a: i * 2.39996, far: 1.35 + ((i * 7) % 10) / 14, at: (i * 0.618) % 1, every: 1.7 + ((i * 3) % 7) / 9, size: 0.028 + ((i * 5) % 6) / 190,
    }));
    this.update(0, 0, 0, true);
  }

  /** `at`: its feet; `half` across and `tall`, its size; `turned`, round her ring. */
  place(at: THREE.Vector3, half: number, tall: number, turned: number) {
    this.group.position.copy(at);
    this.group.rotation.z = turned;
    this.group.scale.setScalar(half);
    const up = tall / Math.max(1e-3, half);
    this.breath.position.set(0, up * 0.5, -0.25);
    this.up = up;
  }
  private up = 2;

  update(t: number, k: number, night: number, still: boolean) {
    const colour = this.pool.material.color.copy(this.day).lerp(this.night, night);
    this.breath.material.color.copy(colour);
    (this.specks.material as THREE.MeshBasicMaterial).color.copy(colour);
    const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin((t / EVERY) * TAU - 0.9);
    this.pool.scale.set(2.5 + beat * 0.3 + k * 0.5, 0.62 + beat * 0.08 + k * 0.16, 1);
    this.pool.material.opacity = 0.5 + beat * 0.16 + k * 0.3;
    const round = 2.5 + k * 0.5;
    this.breath.scale.set(round, Math.max(round, this.up * 1.5), 1);
    this.breath.material.opacity = 0.1 + night * 0.12 + beat * 0.06 + k * 0.24;
    this.specks.visible = !still;
    if (still) return;
    for (let i = 0; i < SPECKS; i += 1) {
      const seed = this.seeds[i];
      const x = (t / seed.every + seed.at) % 1;
      // In along the floor, round and round, and then up through it.
      const along = Math.min(1, x / 0.62), up = Math.max(0, (x - 0.5) / 0.5);
      const r = seed.far * (1 - along) ** 1.4 + 0.16 + up * 0.12;
      const a = seed.a + along * 2.6 + up * 3.4;
      const size = seed.size * Math.min(1, x * 7) * (1 - up ** 3) * (1 + k * 0.5);
      p.set(Math.cos(a) * r, 0.05 + up * up * this.up * 0.95, Math.sin(a) * r * 0.5 + 0.1);
      q.setFromAxisAngle(FORWARD, a * 2);
      this.specks.setMatrixAt(i, m.compose(p, q, s.set(size, size * 1.7, size)));
    }
    this.specks.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    // The dot itself is every soul's (souls/props.ts).
    this.pool.material.dispose();
    this.breath.material.dispose();
    this.specks.geometry.dispose();
    (this.specks.material as THREE.Material).dispose();
    this.specks.dispose();
  }
}
