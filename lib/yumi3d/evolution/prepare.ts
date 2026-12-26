import type * as THREE from "three";

import { nextTask, prepareWhenIdle } from "../prepareWhenIdle";
import type { YumiSceneHandle } from "../scene";

/* =========================================================
   Both forms made before the film is asked for (2026-12-18)

   The studio fetched two skins and built two whole forms on the main thread
   before its first frame, and the reader saw one line of text for three to
   six seconds, more than fourteen once (the 2026-12-17 audit, pets #9); a
   reader who pressed skip there lost the only showing. Chi chose to have it
   start at once.

   So the home makes them while it is idle, as soon as a pet it shows is
   ready (HomeFamily), one form a task, and the studio takes them
   (`takePrepared`) instead of building its own. They are plain objects
   until a renderer draws them, so one left untaken costs no GPU memory and
   is simply dropped for the next. A tap before they are made builds them in
   the studio, as before.

   Their programs too (2026-12-26): compiled on her own home, where nothing
   waits for them (`compileAhead`, scene.ts). The studio has as many lights
   as the home and the same map round it, so its programs are the home's to
   the letter and the driver has them already; and so has the home, when it
   puts the new form on. That was over a second of the first opening.
   ========================================================= */

type Prepared = { key: string; from: THREE.Object3D; to: THREE.Object3D };

let prepared: Prepared | null = null;
let preparing: string | null = null;

const keyOf = (id: string, from: number, to: number) => `${id}@${from}>${to}`;

/** Makes `id`'s two forms when the page is idle, and compiles them on `scene`, her home. Returns a cancel for one not started. */
export function prepareEvolution(id: string, from: number, to: number, scene?: () => YumiSceneHandle | null): () => void {
  const key = keyOf(id, from, to);
  if (prepared?.key === key || preparing === key) return () => {};
  preparing = key;
  const cancel = prepareWhenIdle(async () => {
    try {
      const [{ buildCreature }, { loadSkin, soon }] = await Promise.all([import("../outfit"), import("../skin/baked")]);
      await soon([loadSkin(id, from), loadSkin(id, to)]);
      if (preparing !== key) return;
      const old = buildCreature(id, from);
      await nextTask();
      if (preparing !== key || !old) return;
      const next = buildCreature(id, to);
      if (!next) return;
      await Promise.all([old, next].map(form => (form.userData.ready as Promise<unknown> | undefined)?.catch(() => {})));
      if (preparing === key) prepared = { key, from: old, to: next };
      /* The studio's own code too, in a task of its own: run after the tap,
         its modules were a third of a second before the film could start
         (2026-12-19). */
      await nextTask();
      if (preparing === key) await import("./studio");
      // The old one is on her already.
      if (preparing === key) await scene?.()?.compileAhead?.(next);
    } finally {
      if (preparing === key) preparing = null;
    }
  });
  return () => {
    if (preparing === key) preparing = null;
    cancel();
  };
}

/** The two forms made ahead for this evolution, once; null when they were not. */
export function takePrepared(id: string, from: number, to: number): { from: THREE.Object3D; to: THREE.Object3D } | null {
  if (prepared?.key !== keyOf(id, from, to)) return null;
  const { from: old, to: next } = prepared;
  prepared = null;
  return { from: old, to: next };
}

export function resetPreparedForTests() {
  prepared = null;
  preparing = null;
}
