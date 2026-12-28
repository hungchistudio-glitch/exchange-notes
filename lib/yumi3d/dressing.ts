import * as THREE from "three";

import type { YumiOutfit } from "@/lib/shop/catalog";

import { onlyDrawn } from "./drawTogether";
import { drawOnceEach, neverDrawn, oneOfEach, rememberDrawn } from "./evolution/warm";
import { ALL_AT_ONCE, disposeObject, makeThumbnailObject, type OutfitRig, type Step } from "./outfit";
import { nextTask } from "./prepareWhenIdle";
import { HAIRS } from "./realism/light";
import { unhurried, type Making } from "./realism/making";
import { picturesFor } from "./realism/woollens";
import { skinsFor } from "./skin/baked";
import { soulWorld } from "./souls/world";
import { likeTheCanvas } from "./spinBlur";

/* =========================================================
   Her clothes, and a piece she has won, on a stage of its own: the three
   games' (lib/hangyumi, lib/wordvault, lib/starweaver).

   Her homes and the shop's stand show each piece as it comes (`setOutfit`,
   scene.ts). A stage wants her changed in one frame: as she turns edge-on,
   as she drops in. It used to be `rig.apply`, all of it made in that frame: a
   tenth of a second for a hat, half of one for a pet, and whoever opened a
   game before her home had the pet's skin worked out there as well. Now it is
   laid out behind what she has on, a slice at a time, once her pets' skins
   and the pictures of wool and feathers are here; and only the change is left
   for that frame (2026-12-28).
   ========================================================= */

export type Wardrobe = {
  /**
   * Has these made for her, out of sight, and then whatever else is to be
   * ready before she changes (`ahead`: her programs compiled). Settles once
   * they are there for `change`. Where others are asked for meanwhile it is
   * those that are made, for whoever was waiting for the first as well.
   */
  lay(outfit: YumiOutfit | null, ahead?: () => Promise<unknown>): Promise<void>;
  /** Changes her into what was laid out, whole. What is not made by then is made here and now. */
  change(): void;
  /** Puts away what was laid out. */
  clear(): void;
};

function* untilTheChange(steps: Generator<Step, void>): Making<void> {
  for (let step = steps.next(); !step.done && step.value !== ALL_AT_ONCE; step = steps.next()) {
    yield step.value instanceof Promise ? step.value : undefined;
  }
}

export function wardrobe(rig: OutfitRig): Wardrobe {
  /** Asked for and not begun, and what is being made or lies ready. */
  let next: { outfit: YumiOutfit; ahead?: () => Promise<unknown> } | null = null;
  let steps: Generator<Step, void> | null = null;
  let laying: Promise<void> | null = null;

  const clear = () => {
    next = null;
    steps?.return();
    steps = null;
  };

  async function layOut() {
    try {
      while (next) {
        const { outfit, ahead } = next, mine = rig.dress(outfit, true), wanted = () => steps === mine;
        next = null;
        steps = mine;
        void picturesFor(Object.values(outfit));
        await skinsFor(outfit, soulWorld().grown);
        if (wanted()) await unhurried(untilTheChange(mine), nextTask, wanted);
        if (wanted()) await ahead?.();
      }
    } catch (error) {
      // She keeps what she has on, and the game goes on; the crash is reported as any other (lib/crash/report.ts).
      clear();
      setTimeout(() => { throw error; });
    } finally {
      laying = null;
    }
  }

  return {
    lay(outfit, ahead) {
      clear();
      next = { outfit: outfit ?? {}, ahead };
      return (laying ??= layOut());
    },
    change() {
      const mine = steps ?? (next && rig.dress(next.outfit, true));
      next = steps = null;
      for (const step of mine ?? []) if (!(step instanceof Promise)) throwShadows(step);
    },
    clear,
  };
}

/**
 * A piece by itself for her stage to show: its middle at the origin, and of
 * one size whatever it is. Null where it cannot be built, or is not `wanted`
 * any more.
 */
export async function pieceAlone(id: string, radius: number, wanted: () => boolean): Promise<THREE.Object3D | null> {
  let piece: THREE.Object3D | null = null;
  try {
    piece = (await unhurried(makeThumbnailObject(id), nextTask, wanted)) ?? null;
  } catch { /* The page shows it instead. */ }
  if (!piece) return null;
  if (!wanted()) {
    disposeObject(piece);
    return null;
  }
  const sphere = new THREE.Box3().setFromObject(piece).getBoundingSphere(new THREE.Sphere()), holder = new THREE.Group();
  piece.position.sub(sphere.center);
  holder.add(piece);
  holder.scale.setScalar(radius / Math.max(0.05, sphere.radius));
  throwShadows([holder]);
  return holder;
}

/** Between two looks the graphics driver did not know: the page's own. */
const REST_MS = 20;

/** A game's stage: its canvas, its room, the name its looks are remembered under, and how it knows what is being compiled. */
export type Stage = {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; place: string; compiling: (compile: Promise<unknown>) => Promise<unknown>;
};

/**
 * Each look under `root` that this device has never drawn on this stage,
 * drawn once where nobody sees it. The first draw with a program has the
 * graphics driver make a pipeline for it, a twentieth to a fifth of a second
 * each, and all of them came in one frame, with the page held for seconds
 * (evolution/warm.ts). `gone`: it is wanted now, or not at all any more, and
 * what is left is made as it is met; so it is after `patience`, three seconds
 * unless said otherwise.
 */
export async function drawnAhead({ renderer, scene, camera, place }: Stage, root: THREE.Object3D, gone: () => boolean, patience?: number): Promise<void> {
  const objects = gone() ? [] : neverDrawn(oneOfEach(root), place);
  if (!objects.length) return;
  const corner = likeTheCanvas(8, 8);
  // The lamp's own programs as well; and its map then has only the last of these in it, so the stage's next frame draws it afresh.
  const lit = () => { renderer.shadowMap.needsUpdate = true; };
  try {
    rememberDrawn(await drawOnceEach({
      renderer, scene, camera, objects, rest: REST_MS, patience, gone,
      paint: eye => {
        lit();
        renderer.setRenderTarget(corner);
        try { renderer.render(scene, eye); } finally { renderer.setRenderTarget(null); }
      },
    }), place);
  } finally {
    lit();
    corner.dispose();
  }
}

/** The programs of whatever under `root` is drawn compiled, and then `drawnAhead`. */
export async function madeReady(stage: Stage, root: THREE.Object3D, gone: () => boolean, patience?: number): Promise<void> {
  await stage.compiling(stage.renderer.compileAsync(onlyDrawn(root), stage.camera, stage.scene)).catch(() => undefined);
  await drawnAhead(stage, root, gone, patience);
}

/**
 * These throw a shadow, where a stage has a lamp that makes them. A coat's
 * cards (realism/tufts.ts) do not: only their own shader knows where each of
 * them lies, and what the lamp would see is one square. The skin under them
 * does it for both.
 */
export function throwShadows(objects: Iterable<THREE.Object3D>) {
  for (const object of objects) object.traverse(child => { if (child instanceof THREE.Mesh && child.name !== HAIRS) child.castShadow = true; });
}
