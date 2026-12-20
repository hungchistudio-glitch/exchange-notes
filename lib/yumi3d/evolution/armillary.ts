import * as THREE from "three";

import type { EvolutionMoment } from "./timeline";

/* =========================================================
   渾天儀反應爐 · the armillary reactor (Chi, 2026-12-19: 科技神話感)

   Three engraved rings of an old astronomer's instrument close round the
   cocoon as its element gathers, each turning on its own axis, faster as
   the churn rises. Near its end they swing into one plane, nested, and lock
   with a click; a pillar of light goes up through them, and as the cocoon
   opens they are flung outward and fade.

   Built once a film: three tori of metal, their degree marks, four studs
   and the pillar, all compiled with the rest of the studio before its first
   frame. `update` moves them from the timeline's moment; the mirror copy
   (`copyTo`) only follows. Never in front of the form once it is whole.
   ========================================================= */

export type Armillary = {
  group: THREE.Group;
  pillar: THREE.Mesh;
  /** True once, the frame the rings lock. */
  update(m: EvolutionMoment, seconds: number): boolean;
  /** Puts a mirror copy (made by `group.clone()`) where the rings are. */
  copyTo(copy: THREE.Object3D): void;
  dispose(): void;
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Each ring: its size against the cocoon, its tube, how it leans at rest and the axis it turns on. */
const RINGS = [
  { size: 1.34, tube: 0.011, lean: new THREE.Euler(0.35, 0, 0.9), axis: new THREE.Vector3(0, 0, 1), speed: 1.1 },
  { size: 1.52, tube: 0.009, lean: new THREE.Euler(1.2, 0.5, 0), axis: new THREE.Vector3(0, 0, 1), speed: -0.8 },
  { size: 1.7, tube: 0.013, lean: new THREE.Euler(-0.5, 0, -0.4), axis: new THREE.Vector3(0, 0, 1), speed: 0.6 },
] as const;

/** Locked: all three flat, one plane, nested. */
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));

const pillarFragment = /* glsl */ `
  uniform float uShow, uNight;
  uniform vec3 uAccent;
  varying vec2 vUv;
  void main() {
    // Brightest at the cocoon, gone high up; a core of light in a softer sheath, no hard edge.
    float up = 1.0 - vUv.y;
    float across = 1.0 - abs(fract(vUv.x * 2.0) * 2.0 - 1.0);
    float sheath = across * across;
    float core = pow(across, 8.0);
    float a = uShow * pow(up, 2.2) * (0.18 * sheath + 0.55 * core);
    vec3 colour = uNight > 0.5 ? mix(uAccent, vec3(1.0), 0.45 + 0.4 * core) : mix(uAccent, vec3(0.2, 0.26, 0.36), 0.3);
    gl_FragColor = vec4(colour, a * (uNight > 0.5 ? 1.0 : 0.6));
    #include <colorspace_fragment>
  }
`;
const pillarVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export function makeArmillary(radius: number, accent: string, night: boolean, phone: boolean): Armillary {
  const owned: Array<THREE.BufferGeometry | THREE.Material> = [];
  const own = <T extends THREE.BufferGeometry | THREE.Material>(thing: T) => { owned.push(thing); return thing; };
  const tint = new THREE.Color(accent);
  const brass = new THREE.Color("#d8b46a").lerp(tint, 0.35);

  const metal = own(new THREE.MeshStandardMaterial({
    color: brass,
    metalness: 1,
    roughness: 0.26,
    emissive: tint,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0,
  }));
  const marks = own(new THREE.LineBasicMaterial({ color: night ? tint.clone().lerp(new THREE.Color("#ffffff"), 0.4) : brass.clone().multiplyScalar(0.55), transparent: true, opacity: 0 }));

  const group = new THREE.Group();
  group.name = "evolution-armillary";
  const holders: THREE.Group[] = [];
  const spinners: THREE.Group[] = [];
  for (const ring of RINGS) {
    const r = radius * ring.size;
    const holder = new THREE.Group();
    holder.quaternion.setFromEuler(ring.lean);
    const spinner = new THREE.Group();
    const torus = new THREE.Mesh(own(new THREE.TorusGeometry(r, ring.tube * (1 + radius * 0.4), phone ? 6 : 8, phone ? 96 : 160)), metal);
    spinner.add(torus);
    // Degree marks, pointing in: every 5°, longer every 30°.
    const ticks: number[] = [];
    for (let i = 0; i < 72; i += 1) {
      const a = (i / 72) * Math.PI * 2;
      const long = i % 6 === 0 ? 0.075 : 0.035;
      const c = Math.cos(a), s = Math.sin(a);
      ticks.push(c * r, s * r, 0, c * (r - long * radius), s * (r - long * radius), 0);
    }
    const tickGeometry = own(new THREE.BufferGeometry());
    tickGeometry.setAttribute("position", new THREE.Float32BufferAttribute(ticks, 3));
    spinner.add(new THREE.LineSegments(tickGeometry, marks));
    holder.add(spinner);
    group.add(holder);
    holders.push(holder);
    spinners.push(spinner);
  }
  // Four studs on the outer ring: where the instrument's arms would hold it.
  const stud = own(new THREE.OctahedronGeometry(radius * 0.045, 0));
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const mesh = new THREE.Mesh(stud, metal);
    mesh.position.set(Math.cos(a) * radius * RINGS[2].size, Math.sin(a) * radius * RINGS[2].size, 0);
    spinners[2].add(mesh);
  }

  const uniforms = { uShow: { value: 0 }, uNight: { value: night ? 1 : 0 }, uAccent: { value: tint } };
  const pillar = new THREE.Mesh(
    own(new THREE.CylinderGeometry(radius * 0.36, radius * 0.5, 7, 40, 1, true)),
    own(new THREE.ShaderMaterial({
      uniforms,
      vertexShader: pillarVertex,
      fragmentShader: pillarFragment,
      transparent: true,
      depthWrite: false,
      blending: night ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
    })),
  );
  pillar.name = "evolution-pillar";
  pillar.geometry.translate(0, 3.5, 0);
  pillar.renderOrder = 3;

  const spin = new THREE.Quaternion();
  const turning = new THREE.Quaternion();
  let locked = false;

  return {
    group,
    pillar,
    update(m, seconds) {
      const shown = smooth(0.1, 0.8, m.gather);
      const align = smooth(0.6, 0.9, m.churn);
      const flung = smooth(0.1, 0.5, m.form);
      const gone = 1 - smooth(0.18, 0.5, m.form);
      const visible = shown > 0.002 && gone > 0.002;
      group.visible = visible;
      // The click: once, as they come into one plane.
      const lockNow = !locked && m.churn >= 0.9;
      if (lockNow) locked = true;
      if (m.churn < 0.9) locked = false;
      if (visible) {
        const hurry = 1 + 2.4 * smooth(0, 0.6, m.churn);
        holders.forEach((holder, i) => {
          const ring = RINGS[i];
          // Turning on its own axis, faster as the churn rises; swung into one plane to lock.
          spin.setFromAxisAngle(ring.axis, seconds * ring.speed * hurry);
          turning.setFromEuler(ring.lean).multiply(spin);
          holder.quaternion.slerpQuaternions(turning, FLAT, align);
          // Once locked, a slow turn together, and outward as the cocoon opens.
          spinners[i].rotation.z = align >= 1 ? (seconds * 0.35 * (i % 2 ? -1 : 1)) : 0;
          holder.scale.setScalar((0.6 + 0.4 * shown) * (1 + (0.35 + i * 0.12) * flung));
        });
        metal.opacity = shown * gone;
        marks.opacity = 0.75 * shown * gone;
        // Lit from within as they lock, and as the pillar goes up.
        const glow = smooth(0.8, 0.95, m.churn) * (1 - smooth(0.2, 0.6, m.form));
        metal.emissiveIntensity = (night ? 1.4 : 0.55) * glow;
      }
      // The pillar: up at the lock, gone as the form comes out.
      const pillarShow = smooth(0.88, 0.97, m.churn) * (1 - smooth(0.18, 0.62, m.form));
      uniforms.uShow.value = pillarShow * (1 + 0.6 * Math.exp(-Math.max(0, m.churn - 0.9) * 40));
      pillar.visible = pillarShow > 0.002;
      return lockNow;
    },
    copyTo(copy) {
      copy.visible = group.visible;
      const copied = copy.children as THREE.Group[];
      holders.forEach((holder, i) => {
        const twin = copied[i];
        if (!twin) return;
        twin.quaternion.copy(holder.quaternion);
        twin.scale.copy(holder.scale);
        const inner = twin.children[0];
        if (inner) inner.rotation.z = spinners[i].rotation.z;
      });
    },
    dispose() {
      for (const thing of owned) thing.dispose();
    },
  };
}
