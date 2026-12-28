import * as THREE from "three";

import { ELEMENT_ACCENT, elementOf, type PetElement } from "@/lib/shop/elements";

import { makeCreature } from "../outfit";
import { nextTask } from "../prepareWhenIdle";
import type { Room } from "../realism/light";
import { unhurried } from "../realism/making";
import { makeStudioEnvironment } from "../scene";
import { cloneWithSkin } from "../skin";
import { loadSkin, soon } from "../skin/baked";
import { takePrepared } from "./prepare";
import { makeArmillary } from "./armillary";
import { makeScripture } from "./scripture";
import { lavaHeart, layerForm, makeCocoon, makeFlash, makeFloor, type Cocoon } from "./cocoons";
import { makeGrains, type GrainField } from "./grains";
import { beforeAces, makeLens, type Lens } from "./post";
import { drawOnceEach, neverDrawn, oneOfEach, rememberDrawn } from "./warm";
import { sampleGrains, seeded } from "./sample";
import { changeSeconds, grainCount, grandeur, momentAt, PHASES, playRate, skipTo, type EvolutionMoment, type EvolutionStage, type PhaseName } from "./timeline";

/* =========================================================
   The evolution studio (Chi, 2026-12-13: 元素之繭 · 全螢幕攝影棚)

   A full screen seamless studio, black in Yumi Cosmic and white in
   Standard, with a light from above and the form's reflection in the
   floor. The old form stands in it, breaks into grains, its element
   gathers them into a cocoon (grains.ts, cocoons.ts), and they come down
   as the new form.

   Its own WebGL context, for the few seconds it plays, closed when it is
   done: the home's scene keeps hers. Both forms are built fresh here from
   their builders (outfit.ts `makeCreature`) and never changed: the old
   form is hidden once its grains cover it, the new one shown before its
   grains leave it, so no material a builder may share is touched. Nothing
   a builder made is disposed here either; the context's loss frees it on
   the GPU.

   Since Chi's second look (2026-12-13: 光影與運鏡 · 新型態的登場):
   - the camera swings round the cocoon and up while the table makes one
     whole turn, both easing home so the new form faces as it does on her
     (the table used to stop a quarter round, and the sky fox was named in
     profile, looking tilted);
   - the burst plays slowly (`playRate`, timeline.ts), the clock here being
     the timeline's own seconds, integrated;
   - on a computer, bloom and depth of field (post.ts): the grains in
     front of and behind the cocoon go soft, sharp again for the name;
   - a contact shadow under whatever is over the floor;
   - as it is named, the new form shows itself: a crouch, a leap with a
     whole turn, a landing that squashes it and rings the floor.
   ========================================================= */

export type EvolutionCue = "break" | "gather" | "churn" | "lock" | "burst" | "form" | "reveal" | "named" | "done";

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
  /** Everything it draws has been drawn once, out of sight (warm.ts): waited for before `start`. */
  warmed: Promise<void>;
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
const TAU = Math.PI * 2;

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
    /* Antialiased on a phone too, as her home is (2026-12-26): the driver's
       pipelines are made for a number of samples, so without it every one a
       form had there was made again here, 1.2 s of the first opening. */
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, light ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // On Standard's white a pale form (the sky fox) washed out: a little under, and less fill, so it keeps its shading.
  renderer.toneMappingExposure = night ? 1.12 : 0.9;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const environment = makeStudioEnvironment(renderer, { softboxes: true });
  scene.environment = environment;
  const top = new THREE.DirectionalLight(0xffffff, night ? 2.2 : 1.7);
  top.position.set(0.6, 6, 2.4);
  const fill = new THREE.DirectionalLight(0xffffff, night ? 0.45 : 0.3);
  fill.position.set(-4, 0.5, 3);
  const rim = new THREE.DirectionalLight(0xffffff, night ? 1.2 : 0.8);
  rim.position.set(-2, 3, -4.5);
  scene.add(top, fill, rim, new THREE.HemisphereLight(0xffffff, night ? 0x0a0c10 : 0x7d8590, night ? 0.35 : 0.4));
  // What the forms' own light is worked out from (realism/light.ts). Their copies under the floor are lit as they are.
  const room: Room = scene.userData.room = { night: night ? 1 : 0, time: 0, floor: FLOOR, mirrored: true };

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const lens: Lens | null = light ? null : makeLens(renderer, night);
  const exposure = renderer.toneMappingExposure;

  /* Set up a task at a time, so the page draws and answers a finger (its
     skip key) between them, never one stop of most of a second. */
  await nextTask();

  // Made while the home was idle (prepare.ts), or here when the tap came first.
  const made = await takePrepared(id, from, to);
  if (!made) await soon([loadSkin(id, from), loadSkin(id, to)]);
  const oldForm = made?.from ?? (await unhurried(makeCreature(id, from), nextTask));
  const newForm = made?.to ?? (await unhurried(makeCreature(id, to), nextTask));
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
  grains.uniforms.uFloor.value = FLOOR;

  await nextTask();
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

  // Copies whose skins bend with their own bones (skin/), not the originals'.
  await nextTask();
  const oldMirror = cloneWithSkin(oldHolder);
  const newMirror = cloneWithSkin(newHolder);
  for (const copy of [oldMirror, newMirror]) layerForm(copy, false);
  for (const form of [oldHolder, newHolder]) layerForm(form, true);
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

  /* The armillary reactor and the old script (Chi, 2026-12-19: 渾天儀反應爐 ·
     古文字編譯): rings that close round the cocoon and lock into one plane, a
     pillar of light through them, glyphs that orbit it and are drawn in. */
  const armillary = makeArmillary(cocoonRadius, accent, night, light);
  armillary.group.position.copy(core);
  armillary.pillar.position.copy(core);
  table.add(armillary.group, armillary.pillar);
  const armillaryMirror = armillary.group.clone();
  mirrorTable.add(armillaryMirror);
  const scripture = makeScripture(id, to, cocoonRadius, accent, night, light);
  const scriptureMirror = scripture ? new THREE.Mesh(scripture.mesh.geometry, scripture.mesh.material) : null;
  if (scripture && scriptureMirror) {
    scripture.mesh.position.copy(core);
    scriptureMirror.position.copy(core);
    scriptureMirror.frustumCulled = false;
    table.add(scripture.mesh);
    mirrorTable.add(scriptureMirror);
  }

  const floor = makeFloor(FLOOR, night, accent, lens ? colour => beforeAces(colour, exposure) : undefined);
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
    lens?.setSize(width, height);
  };
  frame();

  /* Compiled before the first frame, so it never stalls mid-change. */
  const show = (on: boolean) => { newHolder.visible = newMirror.visible = on; };
  show(true);
  for (const part of cocoon?.parts ?? []) part.visible = true;
  for (const part of [armillary.group, armillary.pillar, armillaryMirror, scripture?.mesh, scriptureMirror]) if (part) part.visible = true;
  camera.position.set(0, look.y + 0.35, distance);
  camera.lookAt(look);
  await nextTask();
  // Through the lens, the scene's programs are the target's (linear, no tone curve), not the screen's.
  if (lens) renderer.setRenderTarget(lens.target);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    // Compiled on its first frame instead.
  }
  renderer.setRenderTarget(null);
  show(false);

  // The timeline's seconds, run at `playRate` (slow through the burst), and the screen's last frame.
  let clock = 0;
  let last = 0;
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
  const focusAt = new THREE.Vector3();
  const span = (name: PhaseName) => (PHASES[name][1] - PHASES[name][0]) * changeLength;
  const running = (x: number) => x > 0 && x < 1;
  const shadowR = floor.uniforms.uShadowR.value;

  /* What it has drawn before it need not again (warm.ts); a phone's is the home's own screen. */
  const place = lens ? "lens" : "screen";
  const paint = (eye: THREE.PerspectiveCamera) => {
    if (lens) lens.render(scene, eye);
    else renderer.render(scene, eye);
  };

  const draw = (now: number) => {
    if (disposed) return;
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    const rate = options.at === undefined ? playRate(clock, to, element) : 1;
    clock += dt * rate;
    const step = dt * rate;
    const seconds = options.at ?? clock;
    room.time = seconds;
    const m = momentAt(seconds, to);
    const u = grains.uniforms;
    u.uRates.value.set(
      running(m.break) ? rate / span("break") : 0,
      running(m.gather) ? rate / span("gather") : 0,
      running(m.form) ? rate / span("form") : 0,
    );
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
        // Hairlines of light as the churn ends, running out over it before it bursts.
        crack = smooth(0.55, 1, m.churn) * 0.3 + smooth(0, 0.14, m.form) * 0.7;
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
        if (part.name.startsWith("evolution-halo")) {
          const i = part.name.endsWith("1") ? 1 : 0;
          part.rotation.z = seconds * (i ? -0.6 : 0.45);
          part.scale.setScalar((0.85 + 0.3 * m.churn) * (1 + i * 0.05) * (0.9 + 0.2 * grand));
        }
      }
      for (const copy of cocoonMirrors) if (copy.userData.heart === undefined) copy.visible = showing > 0.002;
    }

    // The table makes one whole turn between the break and the reveal, easing in and out, so the new
    // form faces the way the old one stood; then it sways a little.
    const u2 = seconds / changeLength;
    const sweep = smooth(PHASES.break[0], PHASES.reveal[0], u2);
    const after = Math.max(0, seconds - changeLength);
    table.rotation.y = TAU * sweep + Math.sin(after * 0.8) * 0.08;
    mirrorTable.rotation.y = table.rotation.y;

    // The camera swings round the cocoon the other way and up over it, and back in front for the reveal.
    const orbit = Math.sin(Math.PI * sweep);
    const near = 1 - 0.12 * smooth(0, 1, m.churn) * grand * (1 - smooth(0, 1, m.form)) + 0.08 * smooth(0, 1, m.reveal) * grand;
    const radius = distance * near;
    const azimuth = -0.62 * orbit * (0.6 + 0.4 * grand);
    // As its name comes up, the form is lifted clear of it.
    aim.copy(look);
    aim.y -= 0.42 * smooth(0, 0.3, m.name);
    camera.position.set(aim.x + Math.sin(azimuth) * radius, aim.y + 0.35 + 0.85 * orbit * grand, aim.z + Math.cos(azimuth) * radius);
    camera.lookAt(aim);

    // Named, it shows itself: a crouch, a leap with a whole turn, a landing that squashes it.
    const pose = m.name;
    const crouch = Math.sin(Math.PI * smooth(0, 0.1, pose)) * (pose < 0.1 ? 1 : 0);
    const air = Math.min(1, Math.max(0, (pose - 0.08) / 0.34));
    const leap = air > 0 && air < 1 ? Math.sin(Math.PI * air) * (0.26 + 0.24 * grand) : 0;
    const spin = TAU * smooth(0, 1, air);
    const land = Math.min(1, Math.max(0, (pose - 0.42) / 0.22));
    const squash = land > 0 && land < 1 ? Math.sin(Math.PI * land) * Math.exp(-land * 2) : 0;
    const sy = 1 - 0.1 * crouch - 0.12 * squash + 0.04 * Math.sin(Math.PI * air) * (air < 1 ? 1 : 0);
    const sxz = 1 + 0.05 * crouch + 0.06 * squash;
    for (const holder of [newHolder, newMirror]) {
      holder.scale.set(sxz, sy, sxz);
      // Squashed about the floor, not its middle.
      holder.position.y = FLOOR * (1 - sy) + leap;
      holder.rotation.y = spin;
    }

    const burst = Math.sin(Math.PI * Math.min(1, m.reveal * 1.5)) * (0.6 + 0.6 * grand);
    flash.set(burst + (element === "stone" ? Math.sin(Math.PI * Math.min(1, m.form * 7)) * 0.9 : 0), 2.2 + 3.5 * m.reveal * grand);
    // Home: the studio goes first, then the form flies (EvolutionStage moves the canvas).
    floor.uniforms.uFade.value = 1 - smooth(0, 0.45, m.home);
    if (land > 0 && land < 1) {
      // Its landing rings the floor.
      floor.uniforms.uRing.value = land * 3.6;
      floor.uniforms.uRingStrength.value = (1 - land) * (0.5 + 0.5 * grand);
    } else {
      floor.uniforms.uRing.value = m.reveal * 4.5;
      floor.uniforms.uRingStrength.value = (1 - m.reveal) * (m.reveal > 0 ? 1 : 0) * (0.6 + 0.6 * grand);
    }
    // A contact shadow under whatever is over the floor: wider and fainter under the floating cocoon and the leap.
    const floating = smooth(0.3, 1, m.gather) * (1 - smooth(0.2, 0.8, m.form));
    floor.uniforms.uShadow.value = floor.shadow + (night ? 0.3 : 0.24) * (1 - 0.45 * floating) * (1 - leap * 1.2);
    floor.uniforms.uShadowR.value = shadowR * (1 + 0.6 * floating + leap * 1.6);

    armillary.update(m, seconds);
    armillary.copyTo(armillaryMirror);
    scripture?.update(m, options.at === undefined ? step : 0);
    if (scriptureMirror && scripture) scriptureMirror.visible = scripture.mesh.visible;

    cue("break", m.break > 0);
    cue("gather", m.gather > 0);
    cue("churn", m.churn > 0);
    // The rings' click; not when a skip has gone past it.
    cue("lock", m.churn >= 0.9 && m.form < 0.05);
    cue("burst", element === "divine" ? m.churn > 0.62 : element === "stone" ? m.form > 0.1 : element === "fire" ? m.form > 0.05 : m.churn > 0.9);
    cue("form", m.form > 0);
    cue("reveal", m.reveal > 0);
    cue("named", m.name > 0);
    options.onMoment?.(m, seconds);

    if (lens) {
      // Soft away from the cocoon while it is matter, sharp for the form and its name; brighter through the burst.
      focusAt.copy(core).applyMatrix4(table.matrixWorld);
      const aperture = 2.2 * smooth(0, 0.6, m.break) * (1 - smooth(0, 0.8, m.reveal));
      lens.set(camera.position.distanceTo(focusAt), aperture, (night ? 1 : 0.5) * (1 + 1.4 * burst));
    }
    paint(camera);
    if (m.done && options.at === undefined) {
      cue("done", true);
      return;
    }
    frameId = requestAnimationFrame(draw);
  };

  return {
    element,
    warmed: drawOnceEach({
      renderer, scene, camera, gone: () => disposed, objects: neverDrawn(oneOfEach(scene), place),
      paint: eye => { try { paint(eye); } finally { renderer.setRenderTarget(null); renderer.clear(); } },
    }).then(drawn => rememberDrawn(drawn, place)).catch(() => undefined),
    start() {
      if (disposed) return;
      clock = 0;
      last = 0;
      cued = new Set();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(draw);
    },
    skip() {
      if (disposed) return;
      clock = Math.max(clock, skipTo(to));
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
      armillary.dispose();
      scripture?.dispose();
      floor.dispose();
      flash.dispose();
      lens?.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
