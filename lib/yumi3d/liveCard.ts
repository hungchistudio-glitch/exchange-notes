import * as THREE from "three";
import type { MouthBeat } from "@/lib/shop/petMouth";

import { shopItem } from "@/lib/shop/catalog";
import { isLivingSkinItem } from "@/lib/shop/livingSkinCollection";

import { collectCollection03Motion, updateCollection03Motion } from "./collection03Motion";
import { madeReady } from "./dressing";
import { gather } from "./gather";
import { bringPieceToLife } from "./livingPieces";
import { coating } from "./realism";
import { runOut, unhurried, type Making } from "./realism/making";
import { buildLivingSkin, type LivingSkin } from "./livingSkins";
import { buildThumbnailObject, disposeObject, makeThumbnailObject } from "./outfit";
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

   Made ready ahead, a step at a time (Chi, 2026-12-20: 先備好再動). Made
   all at once as a card was about to play, a piece was one task of half a
   second to a second at a phone's speed (its skin unpacked, its parts
   built, its shaders compiled, its first draw), and the shop stood still
   each time. Now each of those is a step of its own with the page's frames
   and idle time between (`between`), and the shop asks for the next card
   while the one before is resting (`prepare`), so that when its turn comes
   it only has to be shown.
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
   * Makes a piece ready to play over `host`, out of sight, a step at a time
   * in the page's idle moments. A `play` of the same piece there then only
   * shows it. Asked while one plays, it waits for that one to finish.
   */
  prepare(host: HTMLElement, id: string): void;
  /**
   * Plays a piece over `host`, the card's picture. Settles when it is over,
   * true if it was seen. `seconds`: for longer than a card plays (the pets'
   * audition, app/pet-voices-review), with no touch of its own to begin.
   */
  play(host: HTMLElement, id: string, options?: { seconds?: number }): Promise<boolean>;
  /** A syllable said by the piece playing now: its body bounces (souls/soul.ts, speak). */
  speak(strength: number, mouth?: MouthBeat | null): void;
  /** Still again, now: the reader has something else to look at. */
  stop(): void;
  readonly slow: boolean;
  dispose(): void;
};

type Act = { /** Brings it to life before its first moment, a step at a time. */ wake(): Making<void>; update(t: number, dt: number): void; speak(strength: number, mouth?: MouthBeat | null): void; objects: THREE.Object3D[] };

/** A piece made ready for a card: built, framed in the studio, compiled and drawn once. */
type Ready = { id: string; host: HTMLElement; touch: boolean; side: number; made: Studio; act: Act; clear(): void };

/** What one piece does on its card. Tested for every piece on sale (tests/yumiLiveCards.test.ts). */
export function actFor(id: string, touch = true): Act | null {
  return isSkin(id) ? skinAct(id) : pieceAct(id, buildThumbnailObject(id), touch);
}

const isSkin = (id: string) => shopItem(id)?.slot === "material";

function skinAct(id: string): Act | null {
  const skin: LivingSkin | null = isLivingSkinItem(id) ? buildLivingSkin(id) : null;
  return skin && { objects: [skin.object], *wake() {}, update: t => skin.update(2.4 + t, 1, 120), speak: () => {} };
}

function pieceAct(id: string, object: THREE.Object3D | null, touch: boolean): Act | null {
  const item = shopItem(id);
  if (!item || !object) return null;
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
  // Framed as the picture was, before anything of its life is added.
  function* wake(): Making<void> {
    if (life) return;
    life = bringPieceToLife(id, [piece]);
    // The small animals its soul brought are given their coats before they move (realism/).
    yield* coating(life?.brought ?? []);
    life?.show();
  }
  return {
    objects: [holder],
    wake,
    update(t, dt) {
      if (!life) runOut(wake());
      if (touch && !touched && t >= TOUCH_AT) { touched = true; life?.nudge(0.85); }
      updateCollection03Motion(motion, t * 1.6, false);
      life?.update(t, dt, false, 0);
    },
    speak(strength, mouth) { life?.speak(strength, mouth); },
  };
}

/** The page's next idle moment, or at least its next frame, between one step of making a piece and the next. */
function between(): Promise<void> {
  return new Promise(resolve => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => resolve(), { timeout: 600 });
    else requestAnimationFrame(() => window.setTimeout(resolve, 0));
  });
}

export function createLiveCardStage(): LiveCardStage | null {
  let studio: Studio | null = null;
  let run = 0;
  let stopping = false;
  let disposed = false;
  let slow = false;
  let finish: (() => void) | null = null;
  let playing: Act | null = null;
  /** A piece made ready and waiting to be shown, and one being made: only ever one of each, and never while one plays. */
  let held: Ready | null = null;
  let making: { id: string; host: HTMLElement; done: Promise<Ready | null> } | null = null;
  /** Bumped to let go of a piece being made. */
  let ask = 0;

  const room = (size: number) => {
    studio ??= openStudio(size);
    if (!studio) return null;
    const { canvas, renderer } = studio;
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.cardCanvas = "";
    if (canvas.width !== size) renderer.setSize(size, size, false);
    return studio;
  };
  const sideFor = (host: HTMLElement) => Math.round(Math.min(320, host.clientWidth * 0.94 * Math.min(2, window.devicePixelRatio || 1)));
  const letGo = () => { held?.clear(); held = null; };

  /* One piece is made at a time: one let go of goes on to its next step
     before it is taken out of the studio, and must be out before another
     is framed there. */
  let lane: Promise<unknown> = Promise.resolve();
  function make(host: HTMLElement, id: string, touch: boolean): Promise<Ready | null> {
    const mine = ask;
    const made = lane.then(() => makeNow(host, id, touch, mine));
    lane = made.catch(() => null);
    return made;
  }

  /** A piece built, framed, compiled and drawn once, out of sight, with the page's own moments between each step. */
  async function makeNow(host: HTMLElement, id: string, touch: boolean, mine: number): Promise<Ready | null> {
    const live = () => !disposed && ask === mine && host.isConnected;
    if (!live()) return null;
    // Its soul's code and its skin (unpacked off the page: skin/baked.ts).
    await Promise.all([loadSouls([id]).catch(() => undefined), soon([loadSkin(id, 0)])]);
    await between();
    if (!live()) return null;
    const side = sideFor(host);
    const made = side > 40 ? room(side) : null;
    if (!made) return null;
    // Its parts, and what it is covered with.
    const act = isSkin(id) ? skinAct(id) : pieceAct(id, (await unhurried(makeThumbnailObject(id), between, live)) ?? null, touch);
    if (!act) return null;
    await (act.objects[0].userData.ready as Promise<unknown> | undefined)?.catch(() => undefined);
    await between();
    if (!live()) { for (const object of act.objects) disposeObject(object); return null; }
    const pivot = frameInStudio(made, id, act.objects[0]);
    const clear = () => { made.scene.remove(pivot); disposeObject(pivot); };
    await unhurried(act.wake(), between, live);
    if (!live()) { clear(); return null; }
    act.update(0, 0);
    await between();
    if (!live()) { clear(); return null; }
    // And each of its looks drawn once ahead, where this device never has: a lamb's all in one frame held the shop for two seconds (dressing.ts).
    await madeReady({ renderer: made.renderer, scene: made.scene, camera: made.camera, place: "card", compiling: compile => compile }, pivot, () => !live());
    await between();
    if (!live()) { clear(); return null; }
    // Its first draw, which sends its buffers and textures up, before anyone can see it.
    made.renderer.render(made.scene, made.camera);
    return { id, host, touch, side, made, act, clear };
  }

  /** The piece for this card, made ready ahead or made now. `wanted`: it is still what the reader looks at. */
  async function readyFor(host: HTMLElement, id: string, touch: boolean, wanted: () => boolean): Promise<Ready | null> {
    const fits = (one: Ready | null) => !!one && one.id === id && one.host === host && one.touch === touch && one.side === sideFor(host);
    if (making && (making.id !== id || making.host !== host)) { ask += 1; making = null; }
    if (making) await making.done;
    // Scrolled past while it was being made: made again now, it came to stand in the next card's picture, beside that one's piece (2026-12-28).
    if (!wanted()) return null;
    if (fits(held)) {
      const one = held!;
      held = null;
      return one;
    }
    letGo();
    // And whatever a card before this one was having made is let go of.
    ask += 1;
    return make(host, id, touch);
  }

  function prepare(host: HTMLElement, id: string) {
    if (disposed || finish || slow) return;
    if ((held?.id === id && held.host === host) || (making?.id === id && making.host === host)) return;
    letGo();
    ask += 1;
    const done = make(host, id, true).then(one => {
      if (making?.done !== done) { one?.clear(); return null; }
      making = null;
      held = one;
      return one;
    });
    making = { id, host, done };
  }

  async function play(host: HTMLElement, id: string, options?: { seconds?: number }): Promise<boolean> {
    const seconds = options?.seconds ?? SHOW_SECONDS;
    finish?.();
    const mine = run += 1;
    const current = () => !disposed && run === mine && host.isConnected;
    const ready = await readyFor(host, id, options?.seconds === undefined, current);
    if (!ready) return false;
    if (!current()) { ready.clear(); return false; }
    const { made, act, clear } = ready;

    const { canvas, renderer, scene, camera } = made;
    canvas.style.opacity = "0";
    renderer.render(scene, camera);
    host.append(canvas);
    stopping = false;
    return new Promise(resolve => {
      let t = 0, last = 0, frames = 0, spent = 0, frame = 0;
      let shown = 0, opacity = "0";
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
        // Written only when they change: the shop is a long page, and a write is a restyle of it.
        const next = String(Math.min(1, shown));
        if (next !== opacity) { canvas.style.opacity = next; opacity = next; }
        // The picture underneath goes once it is covered, and is back before it is not.
        if (shown >= 1) { if (host.dataset.playing !== "true") host.dataset.playing = "true"; }
        else if (going && host.dataset.playing !== undefined) delete host.dataset.playing;
      };
      frame = requestAnimationFrame(tick);
    });
  }

  return {
    play,
    prepare,
    speak(strength, mouth) { playing?.speak(strength, mouth); },
    stop() {
      if (finish) stopping = true;
      else run += 1;
      // A piece being made is let go; one already made waits, in case its card is still there.
      ask += 1;
      making = null;
    },
    get slow() { return slow; },
    dispose() {
      disposed = true;
      run += 1;
      ask += 1;
      making = null;
      finish?.();
      letGo();
      if (studio) closeStudio(studio);
      studio = null;
    },
  };
}
