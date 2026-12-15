import * as THREE from "three";

import { shopItem } from "@/lib/shop/catalog";
import { isLivingSkinItem } from "@/lib/shop/livingSkinCollection";

import { collectCollection03Motion, updateCollection03Motion } from "./collection03Motion";
import { gather } from "./gather";
import { bringPieceToLife } from "./livingPieces";
import { buildLivingSkin, type LivingSkin } from "./livingSkins";
import { buildThumbnailObject, disposeObject } from "./outfit";
import { loadSkin, soon } from "./skin/baked";
import { hasSoul, loadSouls } from "./souls/registry";
import { closeStudio, frameInStudio, openStudio, type Studio } from "./thumbnails";

/* =========================================================
   商品卡自己動 (Chi, 2026-12-10)

   The card in the middle plays two or three seconds of what its piece does.
   One small renderer for the whole shop, and one piece in it at a time: its
   canvas is laid over that card's picture, from the same studio, the same
   side and the same distance, so the picture seems to come alive and go
   still again (components/shop/LiveCards.tsx says which card, and when).

   Everything is built, compiled and drawn once out of sight before it is
   shown. Nothing here runs under reduced motion.
   ========================================================= */

/** How long it plays, seconds, and how long it takes to come over the picture and to go. */
export const SHOW_SECONDS = 3;
const FADE = 0.18;
/** When it is touched, so that it does something at once. */
const TOUCH_AT = 0.12;
/** A phone that draws this slowly, seconds a frame, is left alone for the rest of the visit. */
const TOO_SLOW = 1 / 18;

/** Hung from its top: it swings when it is touched. */
const HANGS = new Set(["charm", "mouth", "earrings"]);

export type LiveCardStage = {
  /**
   * Plays a piece over `host`, the card's picture. Settles when it is over,
   * true if it was seen. `seconds`: for longer than a card plays (the pets'
   * audition, app/pet-voices-review), with no touch of its own to begin.
   */
  play(host: HTMLElement, id: string, options?: { seconds?: number }): Promise<boolean>;
  /** A syllable said by the piece playing now: its body bounces (souls/soul.ts, speak). */
  speak(strength: number): void;
  /** Still again, now: the reader has something else to look at. */
  stop(): void;
  readonly slow: boolean;
  dispose(): void;
};

type Act = { update(t: number, dt: number): void; speak(strength: number): void; objects: THREE.Object3D[] };

/** What one piece does on its card. Tested for every piece on sale (tests/yumiLiveCards.test.ts). */
export function actFor(id: string, touch = true): Act | null {
  const item = shopItem(id);
  if (!item) return null;
  if (item.slot === "material") {
    const skin: LivingSkin | null = isLivingSkinItem(id) ? buildLivingSkin(id) : null;
    return skin && { objects: [skin.object], update: t => skin.update(2.4 + t, 1, 120), speak: () => {} };
  }
  const object = buildThumbnailObject(id);
  if (!object) return null;
  let own: THREE.Object3D | null = null;
  object.traverse(child => { if (child.userData.shopSlot) own ??= child; });
  const piece: THREE.Object3D = own ?? object;
  piece.userData.shopSlot = item.slot;
  if (HANGS.has(item.slot)) piece.userData.lifeHang ??= true;
  gather([piece]);
  let life: ReturnType<typeof bringPieceToLife> = null;
  let touched = false;
  const motion = hasSoul(id) ? [] : collectCollection03Motion([piece]);
  // Souls hang things beside a piece as well as in it.
  const holder = new THREE.Group().add(object);
  holder.userData.ready = object.userData.ready;
  return {
    objects: [holder],
    update(t, dt) {
      // Framed as the picture was, before anything of its life is added.
      if (!life) { life = bringPieceToLife(id, [piece]); life?.show(); }
      if (touch && !touched && t >= TOUCH_AT) { touched = true; life?.nudge(0.85); }
      updateCollection03Motion(motion, t * 1.6, false);
      life?.update(t, dt, false, 0);
    },
    speak(strength) { life?.speak(strength); },
  };
}

export function createLiveCardStage(): LiveCardStage | null {
  let studio: Studio | null = null;
  let run = 0;
  let stopping = false;
  let disposed = false;
  let slow = false;
  let finish: (() => void) | null = null;
  let playing: Act | null = null;

  const room = (size: number) => {
    studio ??= openStudio(size);
    if (!studio) return null;
    const { canvas, renderer } = studio;
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.cardCanvas = "";
    if (canvas.width !== size) renderer.setSize(size, size, false);
    return studio;
  };

  async function play(host: HTMLElement, id: string, options?: { seconds?: number }): Promise<boolean> {
    const seconds = options?.seconds ?? SHOW_SECONDS;
    finish?.();
    const mine = run += 1;
    const current = () => !disposed && run === mine && host.isConnected;
    await Promise.all([loadSouls([id]).catch(() => undefined), soon([loadSkin(id, 0)])]);
    if (!current()) return false;
    const side = Math.round(Math.min(320, host.clientWidth * 0.94 * Math.min(2, window.devicePixelRatio || 1)));
    const made = side > 40 ? room(side) : null;
    if (!made) return false;
    const act = actFor(id, options?.seconds === undefined);
    if (!act) return false;
    await (act.objects[0].userData.ready as Promise<unknown> | undefined)?.catch(() => undefined);
    const pivot = frameInStudio(made, id, act.objects[0]);
    const clear = () => { made.scene.remove(pivot); disposeObject(pivot); };
    if (!current()) { clear(); return false; }
    act.update(0, 0);
    await made.renderer.compileAsync(made.scene, made.camera).catch(() => undefined);
    if (!current()) { clear(); return false; }

    const { canvas, renderer, scene, camera } = made;
    canvas.style.opacity = "0";
    renderer.render(scene, camera);
    host.append(canvas);
    stopping = false;
    return new Promise(resolve => {
      let t = 0, last = 0, frames = 0, spent = 0, frame = 0;
      let shown = 0;
      const end = () => {
        cancelAnimationFrame(frame);
        finish = null;
        if (playing === act) playing = null;
        delete host.dataset.playing;
        canvas.remove();
        clear();
        if (frames > 20 && spent / frames > TOO_SLOW) slow = true;
        resolve(shown >= 1);
      };
      finish = end;
      playing = act;
      const tick = (now: number) => {
        if (!current() && !stopping) { end(); return; }
        frame = requestAnimationFrame(tick);
        const since = last ? (now - last) / 1000 : 1 / 60;
        // Sixty a second is enough, on a screen that has more.
        if (since < 1 / 75) return;
        last = now;
        const dt = Math.min(since, 1 / 20);
        if (frames) spent += Math.min(since, 0.25);
        frames += 1;
        t += dt;
        const going = stopping || t > seconds - FADE;
        shown = Math.max(0, Math.min(1.2, shown + (going ? -dt : dt) / FADE));
        if (going && shown <= 0) { shown = t > seconds - FADE ? 1 : 0; end(); return; }
        act.update(t, dt);
        renderer.render(scene, camera);
        canvas.style.opacity = String(Math.min(1, shown));
        // The picture underneath goes once it is covered, and is back before it is not.
        if (shown >= 1) host.dataset.playing = "true";
        else if (going) delete host.dataset.playing;
      };
      frame = requestAnimationFrame(tick);
    });
  }

  return {
    play,
    speak(strength) { playing?.speak(strength); },
    stop() {
      if (finish) stopping = true;
      else run += 1;
    },
    get slow() { return slow; },
    dispose() {
      disposed = true;
      run += 1;
      finish?.();
      if (studio) closeStudio(studio);
      studio = null;
    },
  };
}
