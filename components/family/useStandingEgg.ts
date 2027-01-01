import { useEffect, useRef, useState, type RefObject } from "react";

import { EGG_ID } from "@/lib/shop/companionCollection";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* The egg stood beside Yumi in her scene, in her light and in her mirror, and
   a key kept over it (Chi, 2026-12-11: 3D 蛋站在 Yumi 旁): the one that is
   ready (EggAtHome.tsx) and the one still being looked after (EggInCare.tsx,
   2026-12-31). Which of the two is standing is never both. */

/** Where it stands, to her right, and how tall it is: in her radii. */
const STANDS_AT = 1.55, STANDS_TALL = 1.2;

/* Her scene has one place beside her, and the two hand it over within one
   frame: as the last word goes in, the ready egg is stood there, and then the
   one in care is taken away. It took the ready one with it, and the tour asked
   for a tap on an egg that was gone until the page was opened again
   (2027-01-01). So whoever stood one there last is known, and nobody takes
   away another's. */
const stoodBy = new WeakMap<YumiSceneHandle, object>();
function takeAway(handle: YumiSceneHandle, by: object) {
  if (stoodBy.get(handle) !== by) return;
  stoodBy.delete(handle);
  handle.setBeside?.(null);
}

export type StandingEgg = {
  keyRef: RefObject<HTMLButtonElement | null>;
  /** The layer her canvas is in, once her scene has the egg: the key goes in it. */
  inScene: HTMLElement | null;
  /** No scene to stand it in (no WebGL, or none came): its picture stands there instead. */
  noScene: boolean;
};

export function useStandingEgg({ standing, shown, scene, size = 1, onPress }: {
  standing: boolean;
  shown: boolean;
  scene?: () => YumiSceneHandle | null;
  /** Of its height when it is ready. */
  size?: number;
  /** A finger came down on it. */
  onPress: (event: PointerEvent) => void;
}): StandingEgg {
  const keyRef = useRef<HTMLButtonElement | null>(null);
  /* Whether her scene has it, and the layer her canvas is in: this key is
     laid over the egg there, beside the canvas, so it lines up whatever
     the homes' layers do (a transformed ring, a stage that is a container). */
  const [inScene, setInScene] = useState<HTMLElement | null>(null);
  /* Not before a moment has passed: her scene is made, or taken from where
     it was parked, only after this has mounted. */
  const [noScene, setNoScene] = useState(!scene);
  /* The scene it was last stood in: taken back from that one when the home
     goes, which may already have put her scene away (parked) by then. */
  const [placed] = useState<{ handle: YumiSceneHandle | null }>(() => ({ handle: null }));

  useEffect(() => {
    const want = standing ? { id: EGG_ID, x: STANDS_AT, size: STANDS_TALL * size, shown } : null;
    let frame = 0;
    /* No egg, and none stood anywhere: nothing to place or take away, and no
       frame to ask for (a scene without setBeside was asked every frame). */
    if (!want && !placed.handle) return;
    const until = performance.now() + 2_500;
    const step = () => {
      const handle = scene?.() ?? null;
      // Her scene is not here yet (the homes make it after their parts mount); not waited for past a moment.
      if (!handle?.setBeside) { if (performance.now() < until) frame = requestAnimationFrame(step); return; }
      if (!want) {
        takeAway(placed.handle ?? handle, placed);
        placed.handle = null;
        setInScene(null);
        return;
      }
      placed.handle = handle;
      stoodBy.set(handle, placed);
      handle.setBeside(want);
      // Her photo has room for the egg and nothing to draw it with: its picture, at once.
      if (handle.still) { setNoScene(true); return; }
      if (!shown) return;
      // Its layer, once the scene draws it (it is compiled first).
      const found = handle.besideBox?.()?.canvas.parentElement ?? null;
      if (found) { setInScene(found); setNoScene(false); }
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const late = standing ? window.setTimeout(() => { if (!placed.handle) setNoScene(true); }, 2_500) : 0;
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late); };
  }, [scene, standing, shown, size, placed]);
  // Gone with the home: nothing is left standing in a scene that is parked.
  useEffect(() => () => {
    try { if (placed.handle) takeAway(placed.handle, placed); } catch { /* A scene already disposed has nothing left to take. */ }
  }, [placed]);

  /* Laid over the egg wherever the scene drew it this frame: she floats, and
     the floor moves with her. */
  const press = useRef(onPress);
  useEffect(() => { press.current = onPress; });
  useEffect(() => {
    const key = keyRef.current;
    if (!inScene || !shown || !key) return;
    let frame = 0;
    let was = "";
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const box = scene?.()?.besideBox?.();
      const there = box && box.canvas.parentElement === inScene ? box : null;
      const left = there ? there.left + there.canvas.offsetLeft : 0, top = there ? there.top + there.canvas.offsetTop : 0;
      const now = there ? `${left.toFixed(1)},${top.toFixed(1)},${there.width.toFixed(1)},${there.height.toFixed(1)}` : "";
      if (now === was) return;
      was = now;
      if (!there) { key.style.visibility = "hidden"; return; }
      key.style.visibility = "visible";
      key.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      key.style.width = `${there.width}px`;
      key.style.height = `${there.height}px`;
    };
    follow();
    /* A finger on it is the egg's, not a turn of her: her layer takes her
       touches on Cosmic's home, and this key is inside it. */
    const down = (event: PointerEvent) => { event.stopPropagation(); press.current(event); };
    key.addEventListener("pointerdown", down);
    return () => { cancelAnimationFrame(frame); key.removeEventListener("pointerdown", down); };
  }, [inScene, shown, scene]);

  return { keyRef, inScene, noScene };
}
