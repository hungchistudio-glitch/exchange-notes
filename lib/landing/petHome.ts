import type { Object3D } from "three";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import type { GrowthStage } from "@/lib/shop/growth";
import type { OnSyllable } from "@/lib/shop/petSpeech";
import { coveredWhole, nextTask, onRestingBeat } from "@/lib/yumi3d/prepareWhenIdle";
import { unhurried } from "@/lib/yumi3d/realism/making";
import { createYumiScene, type YumiSceneHandle } from "@/lib/yumi3d/scene";
import { loadSkin } from "@/lib/yumi3d/skin/baked";
import { soulWorld, tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   Whoever hatched on the landing page, at home on Yumi (Chi, 2026-12-26:
   照著真正寵物 app 裡的模樣)

   The app's own stage in the page's card: Yumi wearing it, on her floor, and
   the camera coming up to it as it does on the homes (scene.ts,
   lookClosely). It turns under a finger, its eyes follow, and it wears any
   of its five forms at once: a form is what its souls are told
   (souls/world.ts, `grown`), as on the homes.

   Drawn only while it is on the screen and nothing covers the page. The
   section makes it in a quiet moment and lets it go when it is far
   (components/landing/sections/PetShowcase.tsx).
   ========================================================= */

/** For this long after the last touch, every frame is drawn. */
const RESTLESS_MS = 1200;
/** Nobody has touched it for this long: another form may be made ready. */
const CALM_MS = 900;
/** Were one piece never to compile, it is shown all the same. A first visit takes six (the driver's first draws, scene.ts). */
const DRESS_PATIENCE = 10_000;

/* Where she stands in the card, in its width and height, for each form she
   wears: a grown one lies on top of her, a knight stands at her side and a
   guardian behind her, and each needs its room. `near`: how much of the card
   half of it fills once the camera has come, and `up` how far down the card
   its middle is then. A grown one's middle is its head, for a portrait; what
   it has become is the whole of it, so its head stands higher here and the
   camera further back (Chi, 2026-12-26: 看見寵物變進化). */
const PLACES: Readonly<Record<GrowthStage, { x: number; y: number; r: number; near: number; up: number }>> = {
  0: { x: 0.5, y: 0.48, r: 0.29, near: 1.06, up: 0.5 },
  1: { x: 0.5, y: 0.5, r: 0.28, near: 1.06, up: 0.5 },
  2: { x: 0.5, y: 0.58, r: 0.26, near: 0.66, up: 0.42 },
  3: { x: 0.58, y: 0.55, r: 0.25, near: 0.54, up: 0.34 },
  4: { x: 0.55, y: 0.62, r: 0.215, near: 0.55, up: 0.4 },
};
/* The fawn is measured with the wreath and the swing it is in; the grown whale leaps up and away from its head. */
const ITS_OWN: Readonly<Record<string, Partial<Record<GrowthStage, { near: number; up: number }>>>> = {
  "hatch-forest-fawn": { 0: { near: 1.18, up: 0.48 }, 1: { near: 1.12, up: 0.5 } },
  "hatch-star-whale": { 2: { near: 0.56, up: 0.6 } },
};

export type PetHome = {
  /** True once she is dressed and has been drawn; false where she could not be made. */
  ready: Promise<boolean>;
  /** Her scene, as the evolution's film asks for it. */
  scene(): YumiSceneHandle | null;
  /** Puts it in that form; resolved once it is whole and on the screen. `unseen`: something covers it, so the camera is there at once. */
  wear(stage: GrowthStage, unseen?: boolean): Promise<void>;
  /**
   * The forms it is not in, made ready to be changed into (`meetForm`,
   * scene.ts), in that order, one at a time and only while nobody is touching
   * it and `calm` says so.
   */
  meet(stages: readonly GrowthStage[], calm: () => boolean): Promise<void>;
  /** The camera up to it, or back to all of her. */
  closer(on: boolean): void;
  /** Whether that point of the window is on it, or just beside it. */
  onIt(clientX: number, clientY: number): boolean;
  /** Turns it (close) or her (from afar) as a drag of that many pixels. */
  turn(dx: number, dy: number): void;
  /** Where it looks: a point of the window, or back at the reader. */
  look(clientX: number | null, clientY?: number): void;
  /** Its mouth, in the window's px; null while it is not drawn. */
  mouth(): ReturnType<NonNullable<YumiSceneHandle["mouthOf"]>>;
  /** Touched: it wakes, and is glad of it. */
  touch(strength: number): void;
  greet(): void;
  /** Waiting for an answer: awake until told otherwise. */
  attend(waiting: boolean): void;
  speak: OnSyllable;
  /** Its mouth open for that long, ms: something is coming. */
  gape(ms: number): void;
  /** A mouthful: its mouth opens and shuts, and its body feels it. */
  gulp(): void;
  /** Trembling, its element's light at its feet: ready to evolve. */
  ripe(on: boolean): void;
  night(on: boolean): void;
  play(on: boolean): void;
  dispose(): void;
};

export function createPetHome(canvas: HTMLCanvasElement, id: string, options: {
  stage: GrowthStage;
  night: boolean;
  close: boolean;
}): PetHome | null {
  const item = shopItem(id);
  if (!item) return null;
  const outfit = { [item.slot]: id } as YumiOutfit;

  let handle: YumiSceneHandle | null = null;
  let disposed = false, playing = false, drawable = false, frame = 0;
  let touchedAt = -Infinity;
  let close = options.close, night = options.night;
  let form = options.stage;
  /* A form being made ready: its compile is waited for before anything is let go. */
  let meeting: Promise<boolean> = Promise.resolve(true);
  let told: Readonly<Record<string, number>> = {};
  const size = { width: 0, height: 0 };

  const tell = (stage: GrowthStage) => {
    form = stage;
    told = { ...soulWorld().grown, [id]: stage };
    tellSouls({ grown: told });
  };
  const stir = () => { touchedAt = performance.now(); };
  /* The phoenix chick, glad enough, burns away and is born again three
     seconds later (lib/yumi3d/hatchlings.ts). For a word remembered, not
     while it is being fed or asked: there would be nobody there. */
  const calmly = (strength: number) => (id === "hatch-phoenix" && form === 0 && strength < 1 ? Math.min(strength, 0.2) : strength);

  /* From afar all of her and of it, on her floor; close, it in the middle of the card. */
  const place = () => {
    const { width, height } = size;
    if (!handle || !width || !height) return;
    const at = PLACES[form], y = height * at.y, r = Math.min(width, height) * at.r;
    handle.setScreenAnchor(width * at.x, y, r);
    const floorY = y + r * 1.07;
    handle.setGround?.({
      kind: "reflection",
      floorY,
      ...(night ? {} : { tint: 0xbfd6ec, strength: 0.95, shade: 0.42, reach: 1.05, contact: false }),
      endless: { horizon: y, crest: night ? 0xd8fbff : 0xe4f4ff, trough: night ? 0x010407 : 0x0d1b2e, light: night ? 0.75 : 0.6, shade: night ? 0.4 : 0.42 },
      breathing: true,
    });
  };
  const approach = (immediate = false) => {
    const { width, height } = size;
    if (!close || !width || !height) return;
    const { near, up } = ITS_OWN[id]?.[form] ?? PLACES[form];
    handle?.lookClosely?.({ id, x: width / 2, y: height * up, r: Math.min(width * 0.31, height * 0.33) * near, exact: true }, immediate);
  };
  const measure = () => {
    size.width = canvas.clientWidth;
    size.height = canvas.clientHeight;
    handle?.resize();
    place();
    approach();
  };
  const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);

  const step = (now: number) => {
    frame = 0;
    if (disposed || !playing || !drawable || !handle) return;
    frame = requestAnimationFrame(step);
    const resting = now - touchedAt > RESTLESS_MS && !(close && (handle.closeness?.() ?? 1) < 1) && (handle.resting?.() ?? false);
    if (resting && !onRestingBeat(now)) return;
    handle.frame(now, !coveredWhole(), resting);
  };
  const go = () => { if (!frame && playing && drawable && !disposed) frame = requestAnimationFrame(step); };

  const ready = (async (): Promise<boolean> => {
    // Its skin is read from the file made ahead, never worked out on the spot.
    await loadSkin(id, options.stage);
    await nextTask();
    if (disposed) return false;
    tell(options.stage);
    const made = createYumiScene(canvas, { embedded: true, inspect: true, keepUp: true });
    if (!made) return false;
    handle = made;
    made.setCosmicLevel?.(night ? 1 : 0, true);
    measure();
    await made.ready?.();
    if (disposed) return false;
    made.setOutfit?.(outfit);
    await dressed();
    if (disposed) return false;
    // Drawn once before it is shown: nothing is sent to the screen's memory as it comes.
    approach(true);
    made.frame(performance.now());
    made.holdPrograms?.();
    sized?.observe(canvas);
    drawable = true;
    go();
    return true;
  })().catch(() => false);

  function dressed(): Promise<unknown> {
    return Promise.race([handle?.outfitReady?.(), new Promise(resolve => window.setTimeout(resolve, DRESS_PATIENCE))]);
  }

  return {
    ready,
    scene: () => (disposed ? null : handle),
    async wear(stage, unseen = false) {
      stir();
      await loadSkin(id, stage);
      if (disposed) return;
      stir();
      tell(stage);
      await Promise.race([handle?.catchUp?.(), new Promise(resolve => window.setTimeout(resolve, DRESS_PATIENCE))]);
      if (disposed) return;
      // Any of the five may be asked for again.
      handle?.holdPrograms?.();
      place();
      // While it changed there was nobody to stand in front of, and the camera had begun to go back.
      approach(unseen);
      stir();
    },
    async meet(stages, calm) {
      const [{ makeCreature, disposeObject }, { bringPieceToLife }] = await Promise.all([import("@/lib/yumi3d/outfit"), import("@/lib/yumi3d/livingPieces")]);
      const calmNow = () => calm() && performance.now() - touchedAt > CALM_MS;
      for (const stage of stages) {
        if (disposed || stage === form) continue;
        await loadSkin(id, stage);
        let made: Object3D | null = null;
        for (let done = false; !done && !disposed;) {
          if (!calmNow()) {
            await new Promise(resolve => window.setTimeout(resolve, 200));
            continue;
          }
          if (!made) {
            await nextTask();
            made = (await unhurried(makeCreature(id, stage), nextTask, () => !disposed)) ?? null;
            if (!made) break;
            // What its soul brings is drawn as well: grains, lights, what flies round it.
            bringPieceToLife(id, [made]);
            await nextTask();
          }
          // A finger, or a form asked for: it leaves off at once, and goes on from there once that is over.
          meeting = (handle?.meetForm?.(made, () => disposed || !calmNow()) ?? Promise.resolve(true)).catch(() => true);
          done = await meeting;
        }
        if (made) disposeObject(made);
      }
    },
    closer(on) {
      stir();
      close = on;
      if (on) approach();
      else handle?.lookClosely?.(null);
    },
    onIt: (x, y) => handle?.pieceUnder?.(x, y) === id,
    turn(dx, dy) {
      stir();
      if (close) handle?.turnClose?.(dx, dy);
      else handle?.rotateBy?.(dx, dy);
    },
    look(x, y) {
      if (x !== null) stir();
      handle?.lookAt?.(x, y);
    },
    mouth: () => (drawable ? handle?.mouthOf?.(id) ?? null : null),
    touch(strength) { stir(); handle?.stirPiece?.(id, calmly(strength)); },
    greet() {
      stir();
      if (id === "hatch-phoenix" && form === 0) handle?.stirPiece?.(id, calmly(0.4));
      else handle?.greetPiece?.(id);
    },
    attend(waiting) { handle?.attendPiece?.(waiting ? id : null); },
    speak(strength, mouth) { stir(); handle?.speakPiece?.(id, strength, mouth); },
    gape(ms) { stir(); handle?.speakPiece?.(id, 0.35, { shape: "open", lips: false, shut: false, ms, open: 1, hold: true }); },
    gulp() { stir(); handle?.stirPiece?.(id, calmly(0.5)); handle?.speakPiece?.(id, 0.6); },
    ripe(on) {
      const element = elementOf(id) ?? "divine";
      handle?.setRipe?.(on ? [{ id, day: ELEMENT_DAY[element], night: ELEMENT_ACCENT[element] }] : []);
    },
    night(on) {
      if (night === on) return;
      night = on;
      handle?.setCosmicLevel?.(on ? 1 : 0, true);
      place();
    },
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
      // Only what was said here is unsaid: the home may have told its own already.
      if (soulWorld().grown === told) tellSouls({ grown: {} });
      /* Nothing goes while its compile is in flight (lib/yumi3d/AGENTS.md). */
      void ready.then(() => meeting).finally(() => {
        handle?.dispose();
        // The canvas is never drawn on again: its memory goes now, not when a phone gets round to it.
        const context = handle ? canvas.getContext("webgl2") : null;
        handle = null;
        context?.getExtension("WEBGL_lose_context")?.loseContext();
      });
    },
  };
}
