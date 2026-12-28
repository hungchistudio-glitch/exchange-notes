import * as THREE from "three";

import { EGG_CLUES } from "@/lib/shop/companionCollection";
import type { OnSyllable } from "@/lib/shop/petSpeech";
import { createHatching, makeHatchling, makeShell, type Hatching } from "@/lib/starweaver/hatching";
import { drawOnceEach, inTurn, neverDrawn, oneOfEach, rememberDrawn } from "@/lib/yumi3d/evolution/warm";
import { disposeObject } from "@/lib/yumi3d/outfit";
import { unhurried } from "@/lib/yumi3d/realism/making";
import { hangStudioLight } from "@/lib/yumi3d/scene";
import { loadSkin } from "@/lib/yumi3d/skin/baked";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   The landing page's egg, and whoever is in it (Chi, 2026-12-25: 現場孵一顆)

   The app's own egg and the app's own hatchling (lib/starweaver/hatching.ts),
   on a small canvas in the page. Each word given to it is a crack longer, as
   in the app: the first lets out the colour of whoever is inside, the
   second their voice, the third opens it. Then they are alive here as they
   are beside Yumi: a touch wakes them and their mouth says what they say.

   Made a step at a time, the browser drawing in between, and drawn only
   while it is on the screen: thirty times a second at rest, every frame
   while something happens. The section makes it as it comes near and lets it
   go when it is far (components/landing/sections/PetShowcase.tsx).
   ========================================================= */

/** How many words open it here: as many as a reader's first egg takes. */
export const PET_WORDS = 3;

export type PetStage = {
  /** True once it has been drawn; false where it could not be made. */
  ready: Promise<boolean>;
  /** So many words so far. */
  feed(words: number): void;
  /** Knocks, and opens. */
  open(): void;
  touch(strength: number): void;
  speak: OnSyllable;
  /** On the screen, or not. */
  play(on: boolean): void;
  dispose(): void;
};

const breathe = () => new Promise<void>(resolve => {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (scheduler?.yield) void scheduler.yield().then(resolve, resolve);
  else setTimeout(resolve, 0);
});

const REST_MS = 1000 / 31;
/** The page's own time after each thing the driver had never drawn, and how long it is waited for in all. */
const FIRST_DRAW_REST_MS = 20;
const FIRST_DRAWS_MS = 5000;

export function createPetStage(canvas: HTMLCanvasElement, id: string, { hatched, onKnock, onHatched }: {
  /** Met already: they are simply there. */
  hatched: boolean;
  onKnock(strength: number): void;
  onHatched(): void;
}): PetStage | null {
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

  const clue = EGG_CLUES[id];
  const made: Array<() => void> = [];
  let hatching: Hatching | null = null;
  let disposed = false, playing = false, drawable = false, frame = 0;
  let clock = 0, last = 0, busyUntil = 0;
  let words = 0, opened = hatched;
  const busy = (seconds: number) => { busyUntil = Math.max(busyUntil, clock + seconds); };
  const tellEgg = () => {
    if (opened) return;
    tellSouls({ egg: words / PET_WORDS, eggTone: words >= 1 ? clue?.tone ?? null : null, eggVoice: words >= 2 ? clue?.voice ?? null : null });
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
  camera.position.set(0, 0.35, 1.18 / Math.sin(THREE.MathUtils.degToRad(14)));
  camera.lookAt(0, 0, 0);
  const turn = new THREE.Group();
  scene.add(turn);

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const draw = (now: number) => {
    frame = 0;
    if (disposed || !playing || !drawable || !hatching) return;
    frame = requestAnimationFrame(draw);
    const elapsed = now - last;
    // At rest every other frame of a 60 Hz screen is enough.
    if (clock > busyUntil && elapsed < REST_MS - 2) return;
    last = now;
    const dt = Math.min(0.05, elapsed / 1000);
    clock += dt;
    turn.rotation.y = -0.1 + Math.sin(clock * 0.5) * 0.3;
    turn.position.y = Math.sin(clock * 1.2) * 0.02;
    hatching.update(clock, dt);
    renderer.render(scene, camera);
  };
  const go = () => {
    if (frame || disposed || !playing || !drawable) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };
  const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
    fit();
    if (drawable && !disposed) renderer.render(scene, camera);
  });

  const ready = (async (): Promise<boolean> => {
    // Its skin is read from the file made ahead, never worked out on the spot.
    await loadSkin(id, 0);
    await breathe();
    if (disposed) return false;
    const young = (await unhurried(makeHatchling(id), breathe, () => !disposed)) ?? null;
    await breathe();
    const egg = hatched || disposed ? null : (await unhurried(makeShell(), breathe, () => !disposed)) ?? null;
    if (disposed) { for (const one of [young, egg]) if (one) disposeObject(one); return false; }
    await breathe();
    hatching = createHatching(id, false, { young, egg });
    if (!hatching) return false;
    const live = hatching;
    made.push(() => live.dispose());
    live.onKnock = strength => { busy(0.6); onKnock(strength); };
    live.onHatched = () => { opened = true; busy(4); onHatched(); };
    live.hold();
    tellEgg();
    turn.add(live.object);
    await breathe();
    if (disposed) return false;

    made.push(hangStudioLight(renderer, scene));
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.6));
    const light = (colour: number, strength: number, x: number, y: number, z: number) => {
      const one = new THREE.DirectionalLight(colour, strength);
      one.position.set(x, y, z);
      scene.add(one);
    };
    light(0xfff6ea, 2, 3, 5, 4);
    light(0xcfe4ff, 1.4, -4, 2, -3);
    light(0xffffff, 0.5, -3, -1, 3);
    fit();
    sized?.observe(canvas);

    /* The egg first, then whoever is in it: two tasks, not one. */
    const nest = live.young, holder = nest.parent;
    nest.removeFromParent();
    await inTurn(async () => {
      if (disposed) return;
      await renderer.compileAsync(scene, camera).catch(() => undefined);
      await breathe();
      if (!disposed) await renderer.compileAsync(nest, camera, scene).catch(() => undefined);
      holder?.add(nest);
      if (disposed) return;
      /* The first time a device draws them, one look at a time (evolution/warm.ts): its fourteen new ones in one picture held the page for 1.3 to 2.4 s, in a browser that had never been here (2026-12-27). */
      const drawn = await drawOnceEach({
        renderer, scene, camera, objects: neverDrawn(oneOfEach(scene), "egg"), patience: FIRST_DRAWS_MS, rest: FIRST_DRAW_REST_MS, gone: () => disposed,
        paint: eye => { renderer.render(scene, eye); renderer.clear(); },
      });
      rememberDrawn(drawn, "egg");
    });
    if (disposed) return false;
    // Drawn once whole before it is shown: nothing is sent to the screen's memory as it opens.
    renderer.render(scene, camera);
    await breathe();
    if (disposed) return false;
    live.begin();
    live.update(0, 0.016);
    renderer.render(scene, camera);
    drawable = true;
    go();
    return true;
  })().catch(() => false);

  return {
    ready,
    feed(next) {
      const more = next > words;
      words = Math.max(0, Math.min(PET_WORDS, next));
      tellEgg();
      if (more) { busy(1.6); hatching?.touch(0.5 + words * 0.15); }
    },
    open() { busy(8); hatching?.release(); },
    touch(strength) { busy(2.5); hatching?.touch(strength); },
    speak(strength, mouth) { busy(1.2); hatching?.speak(strength, mouth); },
    play(on) {
      playing = on;
      if (on) go();
      else if (frame) { cancelAnimationFrame(frame); frame = 0; }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      sized?.disconnect();
      tellSouls({ egg: 0, eggTone: null, eggVoice: null });
      /* Nothing goes while its compile is in flight (lib/yumi3d/AGENTS.md). */
      void ready.finally(() => {
        for (const away of made.reverse()) away();
        renderer.dispose();
        // The canvas is never drawn on again: its memory goes now, not when a phone gets round to it.
        renderer.forceContextLoss();
      });
    },
  };
}
