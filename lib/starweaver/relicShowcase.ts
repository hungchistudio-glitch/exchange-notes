import * as THREE from "three";

import { disposeObject, makeThumbnailObject } from "@/lib/yumi3d/outfit";
import { drawnAhead, madeReady, type Stage } from "@/lib/yumi3d/dressing";
import { onlyDrawn } from "@/lib/yumi3d/drawTogether";
import { unhurried } from "@/lib/yumi3d/realism/making";
import { makeStudioEnvironment } from "@/lib/yumi3d/scene";

import { createHatching, makeHatchling, makeShell, type Hatching } from "./hatching";

/* =========================================================
   A relic shown whole (Chi, 2026-11-11: "答對七題後的獎品，應該要有個動畫
   跑出顯示得到的神秘物品"; chose the gate sending it out and a full-screen
   showing). The relic that has just flown out of the star gate arrives
   here: it comes in small and spinning, settles to a slow turn in a cold
   light, with a halo behind it and a few motes circling it. The piece is
   the shop's own model (buildThumbnailObject), so it is what she will wear.

   Its own small renderer on the reveal's canvas, drawn only while the
   reveal is open; under reduced motion it holds still at a three-quarter
   turn. components/starweaver/RelicReveal.tsx loads this lazily.
   ========================================================= */

/** The light it turns in: Starweaver's ice, Nightscale's gold over ink,
    the Mythic Vault's warm gilt, and the first morning of what hatches. */
export type RevealPalette = "ice" | "gold" | "gilt" | "dawn";

const LIGHT: Record<RevealPalette, { stops: [string, string, string, string]; rim: number; fill: number }> = {
  ice: { stops: ["rgba(236,250,252,0.95)", "rgba(150,214,226,0.45)", "rgba(140,130,230,0.12)", "rgba(124,196,209,0)"], rim: 0x9fe3ee, fill: 0xc4ccff },
  gold: { stops: ["rgba(255,244,214,0.95)", "rgba(224,189,106,0.45)", "rgba(110,70,160,0.14)", "rgba(224,189,106,0)"], rim: 0xe9c77a, fill: 0xb9a3e0 },
  gilt: { stops: ["rgba(255,248,226,0.95)", "rgba(240,200,120,0.45)", "rgba(220,150,90,0.12)", "rgba(240,200,120,0)"], rim: 0xffe0a0, fill: 0xffd8c4 },
  dawn: { stops: ["rgba(255,250,240,0.9)", "rgba(255,206,170,0.36)", "rgba(150,190,255,0.14)", "rgba(255,206,170,0)"], rim: 0xffd9b8, fill: 0xbcd6ff },
};

export type RelicShowcase = {
  /** Resolves once the relic has been drawn for the first time: false where it could not be made. */
  ready: Promise<boolean>;
  dispose(): void;
};

/*
 * Made a step at a time (Chi, 2026-12-19: 打開蛋時的動畫有點卡). Pressed on
 * the home, the egg used to stop the screen for a second and a half at four
 * times slower than this Mac: the screen's context, whoever hatched built
 * with its skin worked out on the spot, the studio's light and the egg, all
 * in one task, while the home went on drawing behind. Now its skin is read
 * from the file made ahead (RelicReveal waits for it), and the rest is done
 * in turn, the browser drawing in between.
 */
const breathe = () => new Promise<void>(resolve => {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (scheduler?.yield) void scheduler.yield().then(resolve, resolve);
  else setTimeout(resolve, 0);
});

/** So long at most for what this device has never drawn, for the egg and for who is in it: RelicReveal says its name after twelve seconds, come what may. */
const FIRST_DRAWS_MS = 4500;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

function glowTexture(stops: readonly string[]): THREE.CanvasTexture {
  const paper = document.createElement("canvas");
  paper.width = paper.height = 128;
  const ink = paper.getContext("2d")!;
  const gradient = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, stops[0]);
  gradient.addColorStop(0.3, stops[1]);
  gradient.addColorStop(0.7, stops[2]);
  gradient.addColorStop(1, stops[3]);
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(paper);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRelicShowcase(
  canvas: HTMLCanvasElement,
  itemId: string,
  { reducedMotion = false, palette = "ice", hatch }: {
    reducedMotion?: boolean; palette?: RevealPalette;
    /** It comes out of the reader's egg (hatching.ts), and is alive here as it is on Yumi. */
    hatch?: { onKnock(strength: number): void; onHatched(): void };
  } = {},
): RelicShowcase | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  let disposed = false;
  let frame = 0;
  // What has been made so far, for dispose to take away whenever it comes.
  const made: Array<() => void> = [];
  let stop = () => {};

  const ready = (async (): Promise<boolean> => {
    await breathe();
    if (disposed) return false;
    let piece: THREE.Object3D | null = null;
    let hatching: Hatching | null = null;
    try {
      if (hatch) {
        // Who hatched, then the shell, then the two put together.
        const young = (await unhurried(makeHatchling(itemId), breathe, () => !disposed)) ?? null;
        await breathe();
        const egg = disposed || reducedMotion ? null : (await unhurried(makeShell(), breathe, () => !disposed)) ?? null;
        if (disposed) { for (const one of [young, egg]) if (one) disposeObject(one); return false; }
        await breathe();
        hatching = createHatching(itemId, reducedMotion, { young, egg });
        if (disposed) { hatching?.dispose(); return false; }
      }
      piece = hatching?.object ?? (await unhurried(makeThumbnailObject(itemId), breathe, () => !disposed)) ?? null;
    } catch {
      piece = null;
    }
    if (!piece) return false;
    const holder = new THREE.Group();
    holder.add(piece);
    made.push(() => { if (hatching) hatching.dispose(); else disposeObject(holder); });
    if (disposed) return false;

    await breathe();
    if (disposed) return false;
    const scene = new THREE.Scene();
    const environment = makeStudioEnvironment(renderer);
    // Its light is worked out on the screen's own (PMREM): a task of its own too.
    await breathe();
    if (disposed) return false;
    made.push(() => environment.dispose());
    scene.environment = environment;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1d2330, 0.55));
    const key = new THREE.DirectionalLight(0xfff6ea, 2.4);
    key.position.set(3, 5, 4);
    scene.add(key);
    const light = LIGHT[palette];
    /* A rim from behind in the collection's light: the gate's ice, the gold. */
    const rim = new THREE.DirectionalLight(light.rim, 2.4);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(light.fill, 0.6);
    fill.position.set(-3, -1, 3);
    scene.add(fill);

    /* The piece, centred and made the same size whatever it is. */
    if (!hatching) {
      const sphere = new THREE.Box3().setFromObject(piece).getBoundingSphere(new THREE.Sphere());
      piece.position.sub(sphere.center);
      holder.scale.setScalar(1 / Math.max(0.05, sphere.radius));
    }
    if (hatching && hatch) { hatching.onKnock = hatch.onKnock; hatching.onHatched = hatch.onHatched; }
    const spinner = new THREE.Group();
    spinner.add(holder);
    scene.add(spinner);

    const glow = glowTexture(light.stops);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    halo.position.z = -0.6;
    halo.scale.setScalar(3.4);
    scene.add(halo);
    /* A few motes on a tilted orbit round it. */
    const orbit = new THREE.Group();
    orbit.rotation.set(1.1, 0, 0.35);
    scene.add(orbit);
    const moteMaterial = new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 18; i++) {
      const mote = new THREE.Sprite(moteMaterial);
      const angle = (i / 18) * Math.PI * 2;
      const radius = 1.45 + 0.12 * Math.sin(i * 2.3);
      mote.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      mote.scale.setScalar(0.08 + 0.05 * ((i * 7) % 3));
      orbit.add(mote);
    }
    made.push(() => { (halo.material as THREE.Material).dispose(); moteMaterial.dispose(); glow.dispose(); });

    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
    camera.position.set(0, 0.35, 1.25 / Math.sin(THREE.MathUtils.degToRad(14)));
    camera.lookAt(0, 0, 0);

    function fit() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    let started = 0;
    let last = 0;
    function draw(now: number) {
      if (disposed) return;
      if (!started) started = last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = (now - started) / 1000;
      if (hatching) {
        /* It looks at who brought it up: a slow sway, never its back. */
        const arrive = reducedMotion ? 1 : easeOut(Math.min(1, s / 0.6));
        spinner.scale.setScalar(0.5 + 0.5 * arrive);
        spinner.rotation.y = reducedMotion ? -0.15 : -0.1 + Math.sin(s * 0.5) * 0.35;
        spinner.position.y = reducedMotion ? 0 : Math.sin(s * 1.2) * 0.03;
        hatching.update(s, dt);
        if (!reducedMotion) {
          orbit.rotation.z += dt * 0.35;
          halo.scale.setScalar(3.4 + hatching.flash * 3.2);
          (halo.material as THREE.SpriteMaterial).opacity = Math.min(1, 0.5 + 0.1 * Math.sin(s * 1.6) + hatching.flash * 0.6);
        }
      } else if (reducedMotion) {
        spinner.rotation.y = 0.6;
      } else {
        /* In small and spinning; then a slow turn and a breath. */
        const arrive = easeOut(Math.min(1, s / 0.7));
        spinner.scale.setScalar(0.55 + 0.45 * arrive);
        spinner.rotation.y += dt * (0.55 + 5 * (1 - arrive));
        spinner.position.y = Math.sin(s * 1.2) * 0.04;
        orbit.rotation.z += dt * 0.35;
        (halo.material as THREE.SpriteMaterial).opacity = 0.75 + 0.15 * Math.sin(s * 1.6);
      }
      renderer.render(scene, camera);
      if (!reducedMotion && !document.hidden) frame = requestAnimationFrame(draw);
      else frame = 0;
    }

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      fit();
      if (!frame && !disposed && started) frame = requestAnimationFrame(draw);
    });
    observer?.observe(canvas);
    const onVisibility = () => { if (!document.hidden && !frame && !disposed && started) frame = requestAnimationFrame(draw); };
    document.addEventListener("visibilitychange", onVisibility);
    stop = () => { observer?.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
    fit();

    /* The egg and its light first, then whoever is in it, lit by the same
       scene: the programs are the same, made in two tasks, not one. And what
       this device has never drawn, a look at a time (dressing.ts): all in one
       picture they held the page for three seconds, the first time an egg
       ever opened on it (2026-12-28). */
    const stage: Stage = { renderer, scene, camera, place: "reveal", compiling: compile => compile };
    const gone = () => disposed;
    const young = hatching?.young ?? null;
    const nest = young?.parent ?? null;
    young?.removeFromParent();
    await madeReady(stage, scene, gone, FIRST_DRAWS_MS);
    if (young) {
      await breathe();
      if (!disposed) await renderer.compileAsync(onlyDrawn(young), camera, scene).catch(() => undefined);
      nest?.add(young);
      await drawnAhead(stage, young, gone, FIRST_DRAWS_MS);
    }
    if (disposed) return false;
    /* Drawn once whole, out of sight (the canvas shows once this settles):
       what only comes out of the shell is sent to the screen's memory now,
       not on the frame it opens. */
    renderer.render(scene, camera);
    await breathe();
    if (disposed) return false;
    hatching?.begin();
    if (hatching && reducedMotion) hatch?.onHatched();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
    return true;
  })().catch(() => false);

  return {
    ready,
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      stop();
      /* Nothing goes while its compile is in flight (lib/yumi3d/AGENTS.md). */
      void ready.finally(() => {
        for (const away of made.reverse()) away();
        renderer.dispose();
      });
    },
  };
}
