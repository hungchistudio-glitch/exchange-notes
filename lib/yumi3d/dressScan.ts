import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";

/* =========================================================
   Trying a piece on in the shop: the scan ring (Chi, 2026-12-07)

   Chi: 掃描後變裝應該要做細緻，掃到哪變到哪的真實感要做細緻. Until now a
   piece simply appeared once its shaders were compiled, and the one it
   replaced was gone at once. She chose 掃描環切換, with all four details:
   方向跟著配件, 舊配件化成光點, 台座發射掃描光, 掃描音效.

   - The pad fires a ring of light up to the piece, and it passes over it.
     Exactly where the ring is, the old piece is cut away and the new one is
     there: both are clipped by one plane (three.js's local clipping), the
     new on the side the ring has passed, the old on the side it has yet to.
     The cut is per pixel, on the GPU, in her reflection too.
   - A fine line of light runs on her surface along the cut, and a solid
     piece shows its cut face, lit (overlays drawn only while it runs).
   - The old piece goes to points of light as the ring leaves it, falling
     and scattering; the new one throws a few sparks as it appears.
   - Its way follows the piece: down from a hat, a brow, the eye's pieces
     and earrings; across her for spectacles, a necklace and the rest; up
     from the pad over her whole body for a skin.
   - Then the ring goes back down into the pad. The stand's owner hears of
     each phase (onPhase) and lights the pad's rim and plays the sound.

   Smooth by construction:
   - Every piece put on in a scanning scene carries one clipping plane from
     birth (adopt, before its compile), parked out of the way when no scan
     runs, so a scan never changes a program. The shell carries one too
     (the scene sets it), and its old look is a copy of its own material,
     which three.js finds in its program cache.
   - The ring, the points and the seam's overlay materials are in the scene
     from the start, so the scene's first compile (ready) builds them.
   - Nothing is allocated per frame. A scan's start does the arithmetic
     (bounds, the points' places) once.
   Never under reduced motion (the scene does not make one).
   ========================================================= */

type Leaving = { object: THREE.Object3D; done: () => void };

type Running = {
  /** Model space: the side the ring has passed is dot(dir, x) < seam. */
  dir: THREE.Vector3;
  /** The ring's own plane's normal (dir, or its opposite). */
  face: THREE.Vector3;
  centre: THREE.Vector3;
  lo: number;
  hi: number;
  margin: number;
  sweep: number;
  radius: number;
  quaternion: THREE.Quaternion;
  overlays: THREE.Mesh[];
  swapped: boolean;
  homed: boolean;
};

type Transition = {
  active: boolean;
  phase: "pending" | "running";
  t: number;
  arriving: THREE.Object3D[];
  leaving: Leaving[];
  slots: Set<string>;
  shellChanged: boolean;
  shellArrives: boolean;
  ghost: THREE.Mesh | null;
  ghostTextures: THREE.Texture[];
  /** The seam's overlays, made and compiled before the ring goes, hidden till then. */
  prepared: THREE.Mesh[];
  run: Running | null;
};

export type DressScanPhase = "launch" | "sweep" | "done" | "home";

export type DressScan = {
  /** For the shell's material: the plane every scanning material carries when no scan runs. */
  readonly parkedPlanes: THREE.Plane[];
  /** Before the outfit changes; `active` false changes it at once, as before (her first dress). */
  begin(active: boolean): void;
  /** The outfit rig's hook: a piece taken off stays until the ring has passed it. */
  leave(object: THREE.Object3D): Promise<void> | undefined;
  /** The outfit rig's hook: the shell's look is about to change (outfit.ts). */
  shellChanging(shell: THREE.Mesh | null, before: (() => THREE.MeshPhysicalMaterial) | null): void;
  /** Pieces just put on, before their compile: given their clipping plane. */
  adopt(added: THREE.Object3D[]): void;
  /** The shell's mesh, if its new look needs compiling before the ring may pass. */
  shellToCompile(): THREE.Mesh | null;
  /**
   * Everything is compiled: the ring goes once `ready` settles, and the
   * seam's overlays, made now, once `compile` has built their programs.
   */
  arm(ready: Promise<unknown>, compile?: (overlays: THREE.Object3D[]) => Promise<unknown>): void;
  /** Per frame, after the outfit's own sync and before the ground and the render. */
  step(dt: number, shellPx: number): void;
  /** A scan still running ends where it would have. */
  settle(): void;
  /** True while a ring is waiting to go or going (it is drawn every frame then). */
  readonly busy: boolean;
  dispose(): void;
};

const LAUNCH = 0.3;
const RETURN = 0.34;
const MOTE_LIFE = 1.1;
const MOTES = 420;
const GLINTS = 72;
const OVERLAYS = 40;
/* The ring seen from a little above, as the pad is (ground.ts's TILT). */
const RING_TILT = THREE.MathUtils.degToRad(15);
const SHELL_OUTER = SHELL_RADIUS + TUBE_RADIUS;

const DOWN_SLOTS = new Set(["head", "brow", "pupil", "iris", "earrings"]);
const SLOT_ORDER = ["material", "head", "brow", "eyewear", "earrings", "iris", "pupil", "necklace", "neck", "pin", "charm", "mouth"];

/* Geometry that encloses a volume, so a cut through it shows a face. */
const CLOSED = new Set([
  "SphereGeometry", "BoxGeometry", "CapsuleGeometry", "IcosahedronGeometry", "OctahedronGeometry",
  "DodecahedronGeometry", "TetrahedronGeometry", "PolyhedronGeometry", "ExtrudeGeometry", "TorusKnotGeometry",
]);

function closedVolume(geometry: THREE.BufferGeometry): boolean {
  const p = (geometry as THREE.BufferGeometry & { parameters?: Record<string, number | boolean> }).parameters ?? {};
  const full = (key: string, whole: number) => p[key] === undefined || Math.abs((p[key] as number) - whole) < 1e-4;
  if (geometry.type === "TorusGeometry") return full("arc", Math.PI * 2);
  if (geometry.type === "CylinderGeometry") return p.openEnded !== true && full("thetaLength", Math.PI * 2);
  if (geometry.type === "SphereGeometry") return full("phiLength", Math.PI * 2) && full("thetaLength", Math.PI);
  return CLOSED.has(geometry.type);
}

/* A material whose own shader moves its vertices (livingSkins.ts places
   instances on the GPU): an overlay drawn with plain vertices would miss it. */
function ownShader(material: THREE.Material): boolean {
  return Object.prototype.hasOwnProperty.call(material, "onBeforeCompile");
}

function materialsOf(object: THREE.Object3D, into: THREE.Material[]) {
  object.traverse(child => {
    const material = (child as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!material) return;
    if (Array.isArray(material)) into.push(...material);
    else into.push(material);
  });
  return into;
}

const easeInOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeIn = (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 3);
const noRaycast = () => {};

const MOTE_VERTEX = /* glsl */ `
  attribute float aSeam;
  attribute vec4 aSeed;
  attribute vec3 aColor;
  attribute float aKind;
  uniform float uClock;
  uniform float uSweep;
  uniform float uSize;
  uniform vec3 uFall;
  uniform vec3 uPush;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    /* Seconds since the ring passed this point. */
    float since = uClock - aSeam * uSweep;
    float spark = step(0.5, aKind);
    float life = mix(0.6 + aSeed.x * 0.5, 0.22 + aSeed.x * 0.16, spark);
    float k = since / life;
    vec3 scatter = (aSeed.yzw - 0.5) * 2.0;
    /* The old piece's points fall away and scatter; a spark leaps off the
       seam the way the ring is going. */
    vec3 p = position + mix(uFall * since * since * 1.6 + scatter * since * 0.55,
                            uPush * since * 1.1 + scatter * since * 0.45, spark);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float alive = step(0.0, since) * step(k, 1.0);
    vAlpha = alive * pow(max(0.0, 1.0 - k), 1.4);
    gl_PointSize = alive * uSize * (0.55 + aSeed.y * 0.9) * mix(1.0, 1.35, spark) * (1.0 - 0.45 * k) / max(0.5, -mv.z);
    vColor = aColor;
  }
`;

const MOTE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.08, 0.5, d);
    gl_FragColor = vec4(vColor * (1.0 + a), a * a * vAlpha);
  }
`;

/* The light sheet inside the ring: faint, brighter toward the ring, with
   the fine circles of a laser fan. */
const SHEET_FRAGMENT = /* glsl */ `
  uniform vec3 uGlow;
  uniform float uLevel;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float fan = smoothstep(0.55, 1.0, r) * 0.13 + 0.015;
    float lines = (0.5 + 0.5 * cos(r * 180.0)) * 0.022 * smoothstep(0.5, 0.95, r);
    float edge = 1.0 - smoothstep(0.96, 1.0, r);
    gl_FragColor = vec4(uGlow, (fan + lines) * edge * uLevel);
  }
`;
const SHEET_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export function createDressScan(parts: {
  model: THREE.Object3D;
  camera: THREE.Camera;
  shellMaterial: THREE.MeshPhysicalMaterial;
  /** 0 Standard .. 1 Cosmic: the scan's colours. */
  cosmic: () => number;
  onPhase?: (phase: DressScanPhase, seconds: number) => void;
}): DressScan {
  const { model, camera, shellMaterial } = parts;

  const parked = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5);
  const arrive = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1e5);
  const leaveSide = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5);
  const PARKED = [parked];
  const ARRIVE = [arrive];
  const LEAVE = [leaveSide];

  // ------------------------------------------------ what it draws with
  const glow = { value: new THREE.Color() };
  const core = new THREE.Color();
  const level = { value: 0 };
  const band = { value: 0.03 };

  function seamMaterial(kind: "band" | "cap", planes: THREE.Plane[]) {
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: kind === "cap" ? THREE.BackSide : THREE.DoubleSide,
      blending: kind === "cap" ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    material.clippingPlanes = planes;
    /* Its colours are written as they are, past the output conversion. */
    const out = kind === "cap"
      ? "gl_FragColor = vec4( mix( uSeamGlow, vec3( 1.0 ), 0.35 + 0.5 * seamBand ), 0.92 * uSeamLevel );"
      : "if ( seamBand < 0.004 ) discard;\n gl_FragColor = vec4( mix( uSeamGlow, vec3( 1.0 ), seamBand * seamBand * 0.6 ), seamBand * uSeamLevel );";
    material.onBeforeCompile = shader => {
      shader.uniforms.uSeamBand = band;
      shader.uniforms.uSeamGlow = glow;
      shader.uniforms.uSeamLevel = level;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\nuniform float uSeamBand;\nuniform vec3 uSeamGlow;\nuniform float uSeamLevel;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
          #if NUM_CLIPPING_PLANES > 0
            float seam = clippingPlanes[ 0 ].w - dot( vClipPosition, clippingPlanes[ 0 ].xyz );
          #else
            float seam = 1e3;
          #endif
          float seamBand = exp( -seam * seam / ( uSeamBand * uSeamBand ) );
          ${out}`);
    };
    material.customProgramCacheKey = () => `dress-seam-${kind}`;
    return material;
  }
  const seams = {
    arrive: { band: seamMaterial("band", ARRIVE), cap: seamMaterial("cap", ARRIVE) },
    leave: { band: seamMaterial("band", LEAVE), cap: seamMaterial("cap", LEAVE) },
  };

  /* Held in the scene, never drawn, so the first compile builds the seam's
     programs (compile walks every object, drawn or not). */
  const holder = new THREE.Group();
  holder.name = "dress-scan";
  const seed = new THREE.BufferGeometry();
  seed.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  for (const material of [seams.arrive.band, seams.arrive.cap, seams.leave.band, seams.leave.cap]) {
    const mesh = new THREE.Mesh(seed, material);
    mesh.visible = false;
    mesh.raycast = noRaycast;
    holder.add(mesh);
  }

  /* The ring: a fine core that reads on a pale sky as on a dark one, a
     glow round it, and the light sheet inside. Its plane is its local XY. */
  const ring = new THREE.Group();
  ring.visible = false;
  const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false });
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const sheetMaterial = new THREE.ShaderMaterial({
    uniforms: { uGlow: glow, uLevel: level },
    vertexShader: SHEET_VERTEX,
    fragmentShader: SHEET_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const coreMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 160), coreMaterial);
  const haloMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 160), haloMaterial);
  const sheetMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96), sheetMaterial);
  for (const mesh of [coreMesh, haloMesh, sheetMesh]) {
    mesh.raycast = noRaycast;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    ring.add(mesh);
  }
  holder.add(ring);

  /* The points: the old piece's, falling, and the new one's sparks. */
  const moteGeometry = new THREE.BufferGeometry();
  const motePosition = new Float32Array((MOTES + GLINTS) * 3);
  const moteSeam = new Float32Array(MOTES + GLINTS);
  const moteSeed = new Float32Array((MOTES + GLINTS) * 4);
  const moteColour = new Float32Array((MOTES + GLINTS) * 3);
  const moteKind = new Float32Array(MOTES + GLINTS);
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePosition, 3));
  moteGeometry.setAttribute("aSeam", new THREE.BufferAttribute(moteSeam, 1));
  moteGeometry.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 4));
  moteGeometry.setAttribute("aColor", new THREE.BufferAttribute(moteColour, 3));
  moteGeometry.setAttribute("aKind", new THREE.BufferAttribute(moteKind, 1));
  moteGeometry.setDrawRange(0, 0);
  const moteUniforms = {
    uClock: { value: 0 },
    uSweep: { value: 1 },
    uSize: { value: 40 },
    uFall: { value: new THREE.Vector3(0, -1, 0) },
    uPush: { value: new THREE.Vector3(0, -1, 0) },
  };
  const motes = new THREE.Points(moteGeometry, new THREE.ShaderMaterial({
    uniforms: moteUniforms,
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  motes.frustumCulled = false;
  motes.visible = false;
  motes.raycast = noRaycast;
  motes.renderOrder = 6;
  holder.add(motes);
  model.add(holder);

  // ------------------------------------------------ reusable scratch
  const inverse = new THREE.Matrix4();
  const relative = new THREE.Matrix4();
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  const corner = new THREE.Vector3();
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const padPosition = new THREE.Vector3();
  const padQuaternion = new THREE.Quaternion();
  let padRadius = SHELL_OUTER * 1.3;
  const fromPosition = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3(1, 0, 0);
  const local = new THREE.Plane();
  let shellMesh: THREE.Mesh | null = null;

  let collecting: Transition | null = null;
  let current: Transition | null = null;
  let shellPxNow = 120;

  function fresh(active: boolean): Transition {
    return {
      active, phase: "pending", t: 0, arriving: [], leaving: [], slots: new Set(),
      shellChanged: false, shellArrives: false, ghost: null, ghostTextures: [], prepared: [], run: null,
    };
  }

  function setPlanes(objects: THREE.Object3D[], planes: THREE.Plane[]) {
    const list: THREE.Material[] = [];
    for (const object of objects) materialsOf(object, list);
    for (const material of list) material.clippingPlanes = planes;
  }

  function colours() {
    const cosmic = parts.cosmic() >= 0.5;
    /* Written as they are (see seamMaterial): sRGB figures. */
    glow.value.setHex(cosmic ? 0x8ff1ff : 0x8fc4ff, THREE.LinearSRGBColorSpace);
    core.setHex(cosmic ? 0xe2fcff : 0x2a5bd7);
    coreMaterial.color.copy(core);
    haloMaterial.color.setHex(cosmic ? 0x6fe9ff : 0x7fb4ff);
  }

  /** A mesh's own box, in her frame (so her turn does not inflate it). */
  function addMesh(mesh: THREE.Mesh | THREE.Points) {
    const instanced = mesh as unknown as THREE.InstancedMesh;
    let own: THREE.Box3 | null;
    if (instanced.isInstancedMesh) {
      if (!instanced.boundingBox) instanced.computeBoundingBox();
      own = instanced.boundingBox;
    } else {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      own = mesh.geometry.boundingBox;
    }
    if (!own || own.isEmpty()) return;
    relative.multiplyMatrices(inverse, mesh.matrixWorld);
    box.union(part.copy(own).applyMatrix4(relative));
  }

  /** The bounds of what is changing, in her frame: a skin's are her shell's. */
  function bounds(tr: Transition) {
    box.makeEmpty();
    if (tr.slots.has("material") && shellMesh) {
      addMesh(shellMesh);
      box.expandByScalar(SHELL_OUTER * 0.06);
    }
    const objects = [...tr.arriving, ...tr.leaving.map(l => l.object)]
      .filter(object => !(tr.slots.has("material") && object.userData.shopSlot === "material"));
    for (const object of objects) {
      object.traverse(child => {
        const mesh = child as THREE.Mesh;
        if ((mesh.isMesh || (mesh as unknown as THREE.Points).isPoints) && !mesh.userData.dressOverlay && mesh.geometry?.attributes?.position) addMesh(mesh);
      });
    }
    if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(4, 4, 2));
    return box;
  }

  /** dir tilted toward the camera, so the ring is seen from a little above. */
  function tilted(base: THREE.Vector3, axis: THREE.Vector3, out: THREE.Vector3) {
    w.copy(camera.position);
    model.worldToLocal(w).normalize();
    w.addScaledVector(axis, -w.dot(axis));
    if (w.lengthSq() < 1e-6) w.set(0, 0, 1);
    w.normalize();
    out.copy(axis).multiplyScalar(Math.cos(RING_TILT)).addScaledVector(w, Math.sin(RING_TILT)).normalize();
    if (base.dot(axis) < 0) out.negate();
    return out;
  }

  function seamPoint(run: Running, seam: number, out: THREE.Vector3) {
    return out.copy(run.centre).addScaledVector(run.dir, seam - run.dir.dot(run.centre));
  }

  function buildOverlays(objects: THREE.Object3D[], side: "arrive" | "leave", into: THREE.Mesh[]) {
    const candidates: { mesh: THREE.Mesh; size: number }[] = [];
    for (const object of objects) {
      object.traverse(child => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
        if (mesh.userData.dressOverlay || Array.isArray(mesh.material) || !mesh.geometry?.attributes?.position) return;
        if (side === "arrive" && mesh.userData.dressGhost) return;
        const material = mesh.material as THREE.Material;
        if (!material.visible || ownShader(material) || mesh.geometry.morphAttributes.position) return;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        candidates.push({ mesh, size: (mesh.geometry.boundingSphere?.radius ?? 0) * mesh.getWorldScale(v).x });
      });
    }
    candidates.sort((a, b) => b.size - a.size);
    for (const { mesh } of candidates.slice(0, Math.max(0, OVERLAYS - into.length))) {
      const material = mesh.material as THREE.Material;
      const kinds: ("band" | "cap")[] = ["band"];
      if (!material.transparent && material.depthWrite && material.side === THREE.FrontSide && closedVolume(mesh.geometry)) kinds.push("cap");
      for (const kind of kinds) {
        const overlay = new THREE.Mesh(mesh.geometry, seams[side][kind]);
        overlay.userData.dressOverlay = true;
        overlay.raycast = noRaycast;
        overlay.frustumCulled = mesh.frustumCulled;
        overlay.renderOrder = mesh.renderOrder + 1;
        mesh.add(overlay);
        into.push(overlay);
      }
    }
  }

  /** Points on what is leaving (falling) and on what arrives (sparks). */
  function sample(tr: Transition, run: Running) {
    let count = 0;
    const span = Math.max(1e-3, run.hi - run.lo);
    const sources = (objects: THREE.Object3D[]) => {
      const found: { object: THREE.Mesh | THREE.Points; weight: number; colour: THREE.Color }[] = [];
      for (const object of objects) {
        object.traverse(child => {
          const mesh = child as THREE.Mesh;
          if (!(mesh.isMesh || (mesh as unknown as THREE.Points).isPoints) || mesh.userData.dressOverlay) return;
          if ((mesh as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) return;
          const material = mesh.material as THREE.Material & { color?: THREE.Color };
          if (!material || ownShader(material) || !mesh.geometry?.attributes?.position) return;
          /* In the figures the points are written in (sRGB, as the glow is). */
          const colour = material.color ? new THREE.Color().setHex(material.color.getHex(), THREE.LinearSRGBColorSpace) : glow.value.clone();
          found.push({ object: mesh, weight: Math.sqrt(mesh.geometry.attributes.position.count), colour });
        });
      }
      return found;
    };
    const fill = (objects: THREE.Object3D[], wanted: number, kind: 0 | 1, skin: boolean) => {
      let found = sources(objects.filter(object => !(skin && (object.userData.shopSlot === "material" || object.userData.dressGhost))));
      if (skin && shellMesh) {
        const own = objects.find(object => object.userData.shopSlot === "material" || object.userData.dressGhost);
        /* A skin's body is placed on the GPU: its points come from the
           shell it wraps, in its own colour. */
        let tint: THREE.Color | null = null;
        own?.traverse(child => {
          const colour = ((child as THREE.Mesh).material as { color?: THREE.Color } | undefined)?.color;
          if (!tint && colour) tint = new THREE.Color().setHex(colour.getHex(), THREE.LinearSRGBColorSpace);
        });
        const weight = found.reduce((sum, f) => sum + f.weight, 0);
        if (own) found = [...found, { object: shellMesh, weight: Math.max(1, weight * 3), colour: tint ?? glow.value.clone() }];
      }
      if (!found.length) return;
      const total = found.reduce((sum, f) => sum + f.weight, 0);
      for (let n = 0; n < wanted && count < MOTES + GLINTS; n += 1) {
        let pick = Math.random() * total;
        let source = found[0];
        for (const f of found) { pick -= f.weight; if (pick <= 0) { source = f; break; } }
        const position = source.object.geometry.attributes.position;
        corner.fromBufferAttribute(position as THREE.BufferAttribute, Math.floor(Math.random() * position.count));
        corner.applyMatrix4(source.object.matrixWorld).applyMatrix4(inverse);
        corner.toArray(motePosition, count * 3);
        moteSeam[count] = THREE.MathUtils.clamp((run.dir.dot(corner) - run.lo) / span, 0, 1);
        moteSeed[count * 4] = Math.random();
        moteSeed[count * 4 + 1] = Math.random();
        moteSeed[count * 4 + 2] = Math.random();
        moteSeed[count * 4 + 3] = Math.random();
        /* The piece's own colour, lit; a spark is nearly white. */
        v.set(source.colour.r, source.colour.g, source.colour.b).lerp(w.set(glow.value.r, glow.value.g, glow.value.b), kind ? 0.7 : 0.35);
        moteColour[count * 3] = v.x;
        moteColour[count * 3 + 1] = v.y;
        moteColour[count * 3 + 2] = v.z;
        moteKind[count] = kind;
        count += 1;
      }
    };
    const leaving = tr.leaving.map(l => l.object);
    if (tr.ghost) leaving.push(tr.ghost);
    fill(leaving, MOTES, 0, tr.slots.has("material"));
    const arriving = [...tr.arriving];
    if (tr.shellArrives && shellMesh) arriving.push(shellMesh);
    fill(arriving, GLINTS, 1, tr.slots.has("material"));
    for (const name of ["position", "aSeam", "aSeed", "aColor", "aKind"]) moteGeometry.attributes[name].needsUpdate = true;
    moteGeometry.setDrawRange(0, count);
    moteUniforms.uFall.value.set(0, -1, 0);
    moteUniforms.uPush.value.copy(run.dir);
    motes.visible = count > 0;
  }

  /** The seam's overlays for a transition, hidden until its ring goes (start). */
  function prepare(tr: Transition) {
    // Sizes are read in the world: the pieces were only just put on.
    model.updateMatrixWorld(true);
    const made: THREE.Mesh[] = [];
    buildOverlays(tr.arriving, "arrive", made);
    if (tr.shellArrives && shellMesh) buildOverlays([shellMesh], "arrive", made);
    const leaving = tr.leaving.map(l => l.object);
    if (tr.ghost) leaving.push(tr.ghost);
    buildOverlays(leaving, "leave", made);
    if (tr.slots.has("material") && shellMesh) {
      /* A skin's body is placed on the GPU, past an overlay's reach: its
         seam is drawn on the shell it wraps, a hair proud of it. */
      const skinSeam = new THREE.Mesh(shellMesh.geometry, seams.arrive.band);
      skinSeam.userData.dressOverlay = true;
      skinSeam.raycast = noRaycast;
      skinSeam.scale.setScalar(1.025);
      skinSeam.renderOrder = 4;
      shellMesh.add(skinSeam);
      made.push(skinSeam);
    }
    for (const overlay of made) overlay.visible = false;
    tr.prepared = made;
    return made;
  }

  function start(tr: Transition) {
    model.updateMatrixWorld(true);
    inverse.copy(model.matrixWorld).invert();
    colours();

    const slot = SLOT_ORDER.find(s => tr.slots.has(s)) ?? "head";
    const base = slot === "material" ? up.clone() : DOWN_SLOTS.has(slot) ? up.clone().negate() : across.clone();
    const axis = slot === "material" || DOWN_SLOTS.has(slot) ? up : across;
    const dir = tilted(base, axis, new THREE.Vector3());
    const face = dir.dot(axis) < 0 ? dir.clone().negate() : dir.clone();

    const b = bounds(tr);
    let lo = Infinity, hi = -Infinity;
    const centre = b.getCenter(new THREE.Vector3());
    for (let i = 0; i < 8; i += 1) {
      corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
      const along = dir.dot(corner);
      lo = Math.min(lo, along);
      hi = Math.max(hi, along);
    }
    /* Round her, just clear of her widest across the ring's plane (a box's
       corners would put it well out past a round shell). */
    const half = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const reach = axis === up ? Math.max(half.x, half.z) : Math.max(half.y, half.z);
    const span = hi - lo;
    const run: Running = {
      dir, face, centre, lo, hi,
      margin: span * 0.04 + 0.02,
      /* A skin's whole body takes longer than an earring. */
      sweep: THREE.MathUtils.clamp(0.5 + 0.13 * span, 0.55, 1.05),
      radius: Math.max(0.32, reach * 1.1),
      quaternion: new THREE.Quaternion().setFromUnitVectors(zAxis, face),
      overlays: [],
      swapped: false,
      homed: false,
    };
    tr.run = run;

    /* The pad, under her: where the ring is fired from and goes back to. */
    if (shellMesh) {
      const geometry = shellMesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      relative.multiplyMatrices(inverse, shellMesh.matrixWorld);
      part.copy(geometry.boundingBox!).applyMatrix4(relative);
      padPosition.set((part.min.x + part.max.x) / 2, part.min.y - SHELL_OUTER * 0.12, (part.min.z + part.max.z) / 2);
    } else {
      padPosition.set(0, -SHELL_OUTER * 1.1, 0);
    }
    padQuaternion.setFromUnitVectors(zAxis, tilted(up, up, v));
    padRadius = SHELL_OUTER * 1.3;

    band.value = Math.max(0.012, span * 0.012) * model.getWorldScale(v).x;
    if (tr.shellChanged) shellMaterial.visible = tr.shellArrives;
    run.overlays = tr.prepared;
    tr.prepared = [];
    for (const overlay of run.overlays) overlay.visible = true;
    const leaving = tr.leaving.map(l => l.object);
    if (tr.ghost) leaving.push(tr.ghost);
    setPlanes(leaving, LEAVE);
    sample(tr, run);

    tr.phase = "running";
    tr.t = 0;
    ring.visible = true;
    parts.onPhase?.("launch", LAUNCH);
  }

  /** The cut: what has arrived is shown, what is leaving is gone. */
  function swap(tr: Transition) {
    const run = tr.run;
    if (run?.swapped) return;
    if (run) run.swapped = true;
    setPlanes(tr.arriving, PARKED);
    for (const { done } of tr.leaving) done();
    tr.leaving = [];
    if (tr.ghost) {
      tr.ghost.parent?.remove(tr.ghost);
      (tr.ghost.material as THREE.Material).dispose();
      for (const texture of tr.ghostTextures) texture.dispose();
      tr.ghost = null;
      tr.ghostTextures = [];
    }
    for (const overlay of run?.overlays ?? []) overlay.parent?.remove(overlay);
    if (run) run.overlays = [];
    // Made for a ring that never went.
    for (const overlay of tr.prepared) overlay.parent?.remove(overlay);
    tr.prepared = [];
    shellMaterial.clippingPlanes = PARKED;
    if (tr.shellChanged) shellMaterial.visible = tr.shellArrives;
    arrive.set(up, -1e5);
    leaveSide.set(up, 1e5);
    level.value = 0;
  }

  function finish() {
    const tr = current;
    if (!tr) return;
    swap(tr);
    ring.visible = false;
    motes.visible = false;
    moteGeometry.setDrawRange(0, 0);
    current = null;
  }

  return {
    parkedPlanes: PARKED,

    begin(active) {
      if (current) {
        const wasRunning = current.phase === "running";
        finish();
        if (wasRunning) parts.onPhase?.("done", 0);
      }
      collecting = fresh(active);
      arrive.set(up, -1e5);
    },

    leave(object) {
      const tr = collecting;
      if (!tr || !tr.active) return undefined;
      if (object.userData.shopSlot) tr.slots.add(object.userData.shopSlot as string);
      return new Promise<void>(resolve => tr.leaving.push({ object, done: resolve }));
    },

    shellChanging(shell, before) {
      shellMesh = shell ?? shellMesh;
      const tr = collecting;
      if (!tr || !tr.active) return;
      tr.shellChanged = true;
      tr.slots.add("material");
      if (before && shell) {
        const look = before();
        look.clippingPlanes = PARKED;
        const ghost = new THREE.Mesh(shell.geometry, look);
        ghost.raycast = noRaycast;
        ghost.userData.dressGhost = true;
        ghost.renderOrder = shell.renderOrder;
        shell.add(ghost);
        tr.ghost = ghost;
        tr.ghostTextures = [...new Set([look.map, look.roughnessMap, look.metalnessMap].filter((t): t is THREE.Texture => !!t))];
      }
    },

    adopt(added) {
      const tr = collecting;
      for (const object of added) {
        if (tr?.active && object.userData.shopSlot) tr.slots.add(object.userData.shopSlot as string);
      }
      /* Out of sight until the ring reaches them; as they are, with no scan. */
      setPlanes(added, tr?.active ? ARRIVE : PARKED);
      if (tr) tr.arriving.push(...added);
    },

    shellToCompile() {
      const tr = collecting;
      if (!tr || !tr.shellChanged || !shellMesh) return null;
      tr.shellArrives = !tr.arriving.some(object => object.userData.shopSlot === "material");
      return tr.shellArrives ? shellMesh : null;
    },

    arm(ready, compile) {
      const tr = collecting;
      collecting = null;
      if (!tr || !tr.active) return;
      if (!tr.arriving.length && !tr.leaving.length && !tr.shellChanged) return;
      if (tr.shellChanged) tr.shellArrives = !tr.arriving.some(object => object.userData.shopSlot === "material");
      current = tr;
      const overlays = prepare(tr);
      const all = compile && overlays.length ? Promise.all([ready, compile(overlays)]) : ready;
      void all.then(() => { if (current === tr && tr.phase === "pending") start(tr); }, () => {
        if (current === tr) finish();
      });
    },

    step(dt, shellPx) {
      shellPxNow = shellPx || shellPxNow;
      const tr = current;
      if (!tr) return;
      if (tr.phase === "pending") {
        /* The old look holds until the ring comes: the ghost, or the skin
           still on, stands in for the shell. */
        if (tr.shellChanged) shellMaterial.visible = false;
        return;
      }
      const run = tr.run!;
      const tick = Math.min(dt, 1 / 20);
      tr.t += tick;
      const t = tr.t;
      model.updateMatrixWorld();

      const u = (t - LAUNCH) / run.sweep;
      const seam = run.lo - run.margin + (run.hi - run.lo + 2 * run.margin) * easeInOut(u);
      if (!run.swapped) {
        local.normal.copy(run.dir).negate();
        local.constant = seam;
        arrive.copy(local).applyMatrix4(model.matrixWorld);
        local.normal.copy(run.dir);
        local.constant = -seam;
        leaveSide.copy(local).applyMatrix4(model.matrixWorld);
        if (tr.shellChanged) {
          shellMaterial.visible = tr.shellArrives;
          shellMaterial.clippingPlanes = tr.shellArrives ? ARRIVE : PARKED;
        }
        level.value = Math.min(1, Math.max(0, u) * 10, Math.max(0, 1 - u) * 10);
      }
      if (u >= 1 && !run.swapped) {
        swap(tr);
        parts.onPhase?.("done", RETURN);
      }
      if (t >= LAUNCH && t - tick < LAUNCH) parts.onPhase?.("sweep", run.sweep);

      /* The ring: up out of the pad, over the piece, back down. */
      let opacity = 1;
      if (t < LAUNCH) {
        const k = easeOut(t / LAUNCH);
        seamPoint(run, run.lo - run.margin, fromPosition);
        ring.position.lerpVectors(padPosition, fromPosition, k);
        ring.quaternion.slerpQuaternions(padQuaternion, run.quaternion, k);
        const r = padRadius + (run.radius - padRadius) * k;
        ring.scale.set(r, r, 1);
        opacity = Math.min(1, t / (LAUNCH * 0.4));
      } else if (u < 1) {
        seamPoint(run, seam, ring.position);
        ring.quaternion.copy(run.quaternion);
        ring.scale.set(run.radius, run.radius, 1);
      } else {
        const k = easeIn((t - LAUNCH - run.sweep) / RETURN);
        seamPoint(run, run.hi + run.margin, fromPosition);
        ring.position.lerpVectors(fromPosition, padPosition, k);
        ring.quaternion.slerpQuaternions(run.quaternion, padQuaternion, k);
        const r = run.radius + (padRadius - run.radius) * k;
        ring.scale.set(r, r, 1);
        opacity = 1 - k;
        if (k >= 1 && !run.homed) {
          run.homed = true;
          ring.visible = false;
          parts.onPhase?.("home", 0);
        }
      }
      coreMaterial.opacity = 0.95 * opacity;
      haloMaterial.opacity = 0.42 * opacity;
      sheetMaterial.uniforms.uLevel.value = opacity;
      level.value = run.swapped ? 0 : level.value;

      moteUniforms.uClock.value = t - LAUNCH;
      moteUniforms.uSweep.value = run.sweep;
      /* Points sized to her on screen, about 3% of her radius at her distance. */
      w.setFromMatrixPosition(model.matrixWorld);
      moteUniforms.uSize.value = 0.034 * shellPxNow * camera.position.distanceTo(w);

      if (t >= LAUNCH + run.sweep + Math.max(RETURN, MOTE_LIFE)) finish();
    },

    settle() {
      const tr = current;
      if (!tr) return;
      const wasRunning = tr.phase === "running";
      finish();
      if (wasRunning) parts.onPhase?.("done", 0);
    },

    get busy() {
      return current !== null || collecting !== null;
    },

    dispose() {
      finish();
      model.remove(holder);
      seed.dispose();
      for (const material of [seams.arrive.band, seams.arrive.cap, seams.leave.band, seams.leave.cap, coreMaterial, haloMaterial, sheetMaterial, motes.material as THREE.Material]) material.dispose();
      coreMesh.geometry.dispose();
      haloMesh.geometry.dispose();
      sheetMesh.geometry.dispose();
      moteGeometry.dispose();
    },
  };
}
