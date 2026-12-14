import * as THREE from "three";

import { ELEMENT_ACCENT, elementOf, type PetElement } from "@/lib/shop/elements";

import { buildCreature } from "../outfit";
import { makeStudioEnvironment } from "../scene";
import { lavaHeart, makeCocoon, makeFlash, makeFloor, type Cocoon } from "./cocoons";
import { makeGrains, type GrainField } from "./grains";
import { sampleGrains, seeded } from "./sample";
import { changeSeconds, grainCount, grandeur, momentAt, skipTo, type EvolutionMoment, type EvolutionStage } from "./timeline";

/* =========================================================
   The evolution studio (Chi, 2026-12-13: 元素之繭 · 全螢幕攝影棚)

   A full screen seamless studio, black in Yumi Cosmic and white in
   Standard, with a light from above and the form's reflection in the
   floor. The old form stands in it, breaks into grains, its element
   gathers them into a cocoon (grains.ts, cocoons.ts), and they come down
   as the new form.

   Its own WebGL context, for the few seconds it plays, closed when it is
   done: the home's scene keeps hers. Both forms are built fresh here from
   their builders (outfit.ts `buildCreature`) and never changed: the old
   form is hidden once its grains cover it, the new one shown before its
   grains leave it, so no material a builder may share is touched. Nothing
   a builder made is disposed here either; the context's loss frees it on
   the GPU.
   ========================================================= */

export type EvolutionCue = "break" | "gather" | "churn" | "burst" | "form" | "reveal" | "named" | "done";

export type EvolutionOptions = {
  canvas: HTMLCanvasElement;
  id: string;
  from: number;
  to: EvolutionStage;
  night: boolean;
  /** A phone or a slow machine: fewer grains, a lighter cocoon. */
  light: boolean;
  onMoment?: (moment: EvolutionMoment, seconds: number) => void;
  /** A review screen's still: always this many seconds in. */
  at?: number;
  onCue?: (cue: EvolutionCue) => void;
};

export type Evolution = {
  element: PetElement;
  start(): void;
  skip(): void;
  /** Where the new form's middle is on the canvas, in its css px. */
  formPoint(): { x: number; y: number } | null;
  resize(): void;
  dispose(): void;
};

const FLOOR = -1;
/** The new form's half size; the old one is smaller, by how far it has to grow. */
const NEW_RADIUS = 1;
const TURN = -0.35;

function placeOnFloor(object: THREE.Object3D, radius: number): THREE.Group {
  const pivot = new THREE.Group();
  pivot.add(object);
  pivot.rotation.y = TURN;
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3();
  object.traverseVisible(child => {
    if ((child as THREE.Sprite).isSprite || (child as THREE.Points).isPoints || (child as THREE.Line).isLine) return;
    if ((child as THREE.Mesh).isMesh) box.expandByObject(child);
  });
  if (box.isEmpty()) box.setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const scale = radius / (Math.max(size.x, size.y, size.z) / 2 || 1);
  const holder = new THREE.Group();
  pivot.position.set(-centre.x * scale, FLOOR - box.min.y * scale, -centre.z * scale);
  pivot.scale.setScalar(scale);
  holder.add(pivot);
  holder.updateMatrixWorld(true);
  return holder;
}


const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export async function openEvolution(options: EvolutionOptions): Promise<Evolution | null> {
  const { canvas, id, from, to, night, light } = options;
  const element = elementOf(id);
  if (!element) return null;
  const accent = ELEMENT_ACCENT[element];
  const grand = grandeur(to);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !light, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, light ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = night ? 1.12 : 1.02;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const environment = makeStudioEnvironment(renderer, { softboxes: true });
  scene.environment = environment;
  const top = new THREE.DirectionalLight(0xffffff, night ? 2.2 : 1.7);
  top.position.set(0.6, 6, 2.4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(-4, 0.5, 3);
  const rim = new THREE.DirectionalLight(0xffffff, night ? 1.2 : 0.8);
  rim.position.set(-2, 3, -4.5);
  scene.add(top, fill, rim, new THREE.HemisphereLight(0xffffff, night ? 0x0a0c10 : 0x9aa1ab, night ? 0.35 : 0.6));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);

  const oldForm = buildCreature(id, from);
  const newForm = buildCreature(id, to);
  if (!oldForm || !newForm) {
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    return null;
  }
  await Promise.all([oldForm, newForm].map(form => (form.userData.ready as Promise<unknown> | undefined)?.catch(() => {})));

  // Grown by as much as the forms between: an ultimate towers over a grown one.
  const oldHolder = placeOnFloor(oldForm, NEW_RADIUS * (0.55 + 0.1 * Math.max(0, from)));
  const newHolder = placeOnFloor(newForm, NEW_RADIUS);

  const random = seeded(Array.from(`${id}@${to}`).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  const count = grainCount(to, light);
  const grainsFrom = sampleGrains(oldHolder, count, random);
  const grainsTo = sampleGrains(newHolder, count, random);
  const grains: GrainField = makeGrains(element, grainsFrom, grainsTo, accent, night, light, random);
  const core = grainsTo.centre.clone();
  core.y = Math.max(core.y, FLOOR + 0.95);
  grains.uniforms.uCore.value.copy(core);
  grains.uniforms.uCoreR.value = 0.62 + 0.26 * grand;
  grains.uniforms.uGrand.value = grand;

  const cocoon: Cocoon | null = makeCocoon(element, accent, night, light);
  const cocoonRadius = grains.uniforms.uCoreR.value;

  /* What stands in the studio, turning on one table, and its mirror under the floor. */
  const table = new THREE.Group();
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  mirror.position.y = FLOOR * 2;
  const mirrorTable = new THREE.Group();
  mirror.add(mirrorTable);
  scene.add(table, mirror);

  const oldMirror = oldHolder.clone();
  const newMirror = newHolder.clone();
  table.add(oldHolder, newHolder, grains.mesh);
  const grainsMirror = new THREE.Mesh(grains.mesh.geometry, grains.mesh.material);
  grainsMirror.frustumCulled = false;
  mirrorTable.add(oldMirror, newMirror, grainsMirror);
  newHolder.visible = newMirror.visible = false;

  const cocoonMirrors: THREE.Mesh[] = [];
  if (cocoon) for (const part of cocoon.parts) {
    if (part.name.startsWith("evolution-lava")) {
      // Moved about the cocoon's middle every frame.
      table.add(part);
      const copy = new THREE.Mesh(part.geometry, part.material);
      copy.renderOrder = 0;
      copy.userData.heart = part.userData.heart;
      mirrorTable.add(copy);
      cocoonMirrors.push(copy);
    } else if (part.name.startsWith("evolution-halo")) {
      part.position.copy(core);
      part.rotation.x = Math.PI / 2 - 0.35;
      part.position.y += 0.2;
      table.add(part);
    } else if (part.name === "evolution-beam") {
      part.position.x = core.x;
      part.position.z = core.z;
      scene.add(part);
    } else {
      part.position.copy(core);
      part.scale.setScalar(cocoonRadius * (part.name === "evolution-membrane" ? 1.08 : 1));
      table.add(part);
      const copy = new THREE.Mesh(part.geometry, part.material);
      copy.position.copy(part.position);
      copy.scale.copy(part.scale);
      // Under the floor, which is drawn over it part clear.
      copy.renderOrder = 0;
      mirrorTable.add(copy);
      cocoonMirrors.push(copy);
    }
  }

  const floor = makeFloor(FLOOR, night, accent);
  scene.add(floor.mesh);
  const flash = makeFlash(accent, night);
  flash.sprite.position.copy(core);
  scene.add(flash.sprite);

  /* The camera: far enough that the new form, its cocoon and its burst fit any screen. */
  const look = new THREE.Vector3(0, FLOOR + 1.02, 0);
  const aim = look.clone();
  let distance = 6;
  const frame = () => {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const across = Math.atan(Math.tan(half) * camera.aspect);
    const reach = 1.55 + 0.25 * grand;
    distance = reach / Math.sin(Math.min(half, across));
    camera.updateProjectionMatrix();
  };
  frame();

  /* Compiled before the first frame, so it never stalls mid-change. */
  const show = (on: boolean) => { newHolder.visible = newMirror.visible = on; };
  show(true);
  for (const part of cocoon?.parts ?? []) part.visible = true;
  camera.position.set(0, look.y + 0.35, distance);
  camera.lookAt(look);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    // Compiled on its first frame instead.
  }
  show(false);

  let started = 0;
  let offset = 0;
  let frameId = 0;
  let disposed = false;
  let cued = new Set<EvolutionCue>();
  const cue = (name: EvolutionCue, when: boolean) => {
    if (!when || cued.has(name)) return;
    cued.add(name);
    options.onCue?.(name);
  };
  const changeLength = changeSeconds(to);
  const point = new THREE.Vector3();

  const draw = (now: number) => {
    if (disposed) return;
    const seconds = options.at ?? (now - started) / 1000 + offset;
    const m = momentAt(seconds, to);
    const u = grains.uniforms;
    u.uT.value = seconds;
    u.uBreak.value = m.break;
    u.uGather.value = m.gather;
    u.uChurn.value = m.churn;
    u.uForm.value = m.form;
    u.uReveal.value = m.reveal;

    // The old form until its grains cover it; the new one from when they have built it.
    const oldShown = m.break < 0.16;
    oldHolder.visible = oldMirror.visible = oldShown;
    show(m.reveal > 0.2);
    grains.mesh.visible = grainsMirror.visible = m.break > 0 && m.reveal < 1;

    if (cocoon) {
      const c = cocoon.uniforms;
      c.uT.value = seconds;
      let showing = 0, crack = 0;
      if (element === "fire") {
        showing = smooth(0.15, 0.85, m.gather) * (1 - smooth(0.12, 0.38, m.form));
        crack = smooth(0, 0.32, m.form);
      } else if (element === "stone") {
        showing = smooth(0.45, 0.95, m.gather) * (m.form < 0.16 ? 1 : 0);
        crack = smooth(0, 0.14, m.form) + smooth(0.6, 1, m.churn) * 0.25;
      } else {
        showing = smooth(0, 0.5, m.gather) * (1 - smooth(0.2, 0.9, m.reveal)) * (0.6 + 0.4 * smooth(0.3, 0.7, m.churn));
      }
      c.uShow.value = showing;
      c.uCrack.value = crack;
      const molten = element === "fire" ? smooth(0.5, 0.9, m.gather) * (1 - smooth(0.02, 0.18, m.form)) : 0;
      const hearts = [...cocoon.parts, ...cocoonMirrors].filter(part => part.userData.heart !== undefined);
      for (const heart of hearts) {
        const size = lavaHeart(heart.userData.heart as number, seconds, m.churn, cocoonRadius, heart.position);
        heart.position.add(core);
        heart.scale.setScalar(size * 1.05 * molten);
        heart.visible = molten > 0.01;
      }
      for (const part of cocoon.parts) {
        if (part.userData.heart !== undefined) continue;
        part.visible = showing > 0.002;
        if (part.name.startsWith("evolution-lava")) {
      // Moved about the cocoon's middle every frame.
      table.add(part);
      const copy = new THREE.Mesh(part.geometry, part.material);
      copy.renderOrder = 0;
      copy.userData.heart = part.userData.heart;
      mirrorTable.add(copy);
      cocoonMirrors.push(copy);
    } else if (part.name.startsWith("evolution-halo")) {
          const i = part.name.endsWith("1") ? 1 : 0;
          part.rotation.z = seconds * (i ? -0.6 : 0.45);
          part.scale.setScalar((0.85 + 0.3 * m.churn) * (1 + i * 0.05) * (0.9 + 0.2 * grand));
        }
      }
      for (const copy of cocoonMirrors) if (copy.userData.heart === undefined) copy.visible = showing > 0.002;
    }

    // The table turns a quarter as it plays, faster while the cocoon churns, and rests after.
    const after = Math.max(0, seconds - changeLength);
    table.rotation.y = 0.55 * (seconds / changeLength) + 0.9 * smooth(0, 1, m.churn) * grand + Math.sin(after * 0.8) * 0.08;
    mirrorTable.rotation.y = table.rotation.y;

    // The camera comes in as the cocoon churns and steps back for the reveal.
    const near = 1 - 0.1 * smooth(0, 1, m.churn) * grand + 0.08 * smooth(0, 1, m.reveal) * grand;
    // As its name comes up, the form is lifted clear of it.
    aim.copy(look);
    aim.y -= 0.42 * smooth(0, 0.3, m.name);
    camera.position.set(Math.sin(seconds * 0.15) * 0.25, aim.y + 0.35 - 0.1 * smooth(0, 1, m.churn), distance * near);
    camera.lookAt(aim);

    const burst = Math.sin(Math.PI * Math.min(1, m.reveal * 1.5)) * (0.6 + 0.6 * grand);
    flash.set(burst + (element === "stone" ? Math.sin(Math.PI * Math.min(1, m.form * 7)) * 0.9 : 0), 2.2 + 3.5 * m.reveal * grand);
    // Home: the studio goes first, then the form flies (EvolutionStage moves the canvas).
    floor.uniforms.uFade.value = 1 - smooth(0, 0.45, m.home);
    floor.uniforms.uRing.value = m.reveal * 4.5;
    floor.uniforms.uRingStrength.value = (1 - m.reveal) * (m.reveal > 0 ? 1 : 0) * (0.6 + 0.6 * grand);

    cue("break", m.break > 0);
    cue("gather", m.gather > 0);
    cue("churn", m.churn > 0);
    cue("burst", element === "divine" ? m.churn > 0.62 : element === "stone" ? m.form > 0.1 : element === "fire" ? m.form > 0.05 : m.churn > 0.9);
    cue("form", m.form > 0);
    cue("reveal", m.reveal > 0);
    cue("named", m.name > 0);
    options.onMoment?.(m, seconds);

    renderer.render(scene, camera);
    if (m.done && options.at === undefined) {
      cue("done", true);
      return;
    }
    frameId = requestAnimationFrame(draw);
  };

  return {
    element,
    start() {
      if (disposed) return;
      started = performance.now();
      offset = 0;
      cued = new Set();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(draw);
    },
    skip() {
      if (disposed) return;
      const seconds = (performance.now() - started) / 1000 + offset;
      const to2 = skipTo(to);
      if (seconds < to2) offset += to2 - seconds;
    },
    formPoint() {
      newHolder.updateMatrixWorld(true);
      point.copy(grainsTo.centre).applyMatrix4(table.matrixWorld).project(camera);
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      return { x: (point.x * 0.5 + 0.5) * width, y: (0.5 - point.y * 0.5) * height };
    },
    resize: frame,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frameId);
      grains.dispose();
      cocoon?.dispose();
      floor.dispose();
      flash.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
