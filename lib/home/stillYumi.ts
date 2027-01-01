import { littleOnes } from "@/lib/shop/besideHer";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { formOf } from "@/lib/shop/family";
import type { GrowthStage } from "@/lib/shop/growth";
import { formPicture, shippedThumbnail } from "@/lib/shop/pictures";
import type { YumiSceneHandle, YumiSceneOptions } from "@/lib/yumi3d/scene";

/* =========================================================
   Yumi on a phone that draws no 3D

   Chi, 2026-12-29: 手機畫不出 3D 時，首頁也能查字和複習 · 甲：放 Yumi 的照片.
   The homes hang everything on her: Standard's search, review key, messages
   and menu are placed from where her scene draws her, and only once it does.
   With no WebGL there was an empty ring, and the reader had the dock and
   nothing else.

   So this stands where her scene would (lib/yumi3d/scene.ts) and answers to
   the same calls: a photo of the 3D Yumi, taken from the scene itself, goes
   where she is told to, is mirrored in the floor she stands on, and opens
   the menu at a tap. Everything the homes place from her is placed as ever,
   and neither home needs a second way of being laid out.

   It is a photo: she does not turn, blink, reach for a word or wear what she
   has on. Those beside her (lib/shop/besideHer.ts) stand there as their own
   pictures, a hatchling in the form it has, and are tapped as in 3D; the
   egg's picture is EggAtHome's.

   Fetched, code and photo, only where her scene has failed (makeHomeYumi,
   lib/yumi3d/prepareWhenIdle.ts): a phone that draws her asks for neither.
   Pictures moved by the compositor, not a canvas painted again: the phone
   that needs this has the least to spare.
   ========================================================= */

export type StillLook = "standard" | "yumi-cosmic";

/** The photo's side, in her shell's radii, and its name among the shop's pictures, which it is taken with (components/shop/ShopThumbnailsReview.tsx). */
export const PHOTO_ACROSS = 2.2;
export const photoName = (look: StillLook) => (look === "standard" ? "yumi" : "yumi-cosmic");

/** The size everything is laid out at, her radius in px; it is brought to the size she is told to be as one. */
const DRAWN = 86;
/** As her scene eases to a new place (scene.ts, `anchorNow`), which the column under her keeps step with. */
const GLIDE = 7;
/** How far a finger goes before it is no tap, and how far her eye is pulled before the menu opens. */
const TAP = 6, PULL = 40;
/** How much of her the floor gives back, and how far down: as faint as in 3D, or the line she says just under it is not read. */
const MIRROR = 0.26, MIRROR_DEEP = 0.95;
/** The close-up comes and goes with its own ground (Family.module.css, .closeUp). */
const COMES_MS = 260, GOES_MS = 460;

/**
 * Where those beside her stand: which side of her, and how far back. The
 * first at her left, the next at her right, the third behind the first; all
 * three in a row at her left while the egg has her right (EggAtHome.tsx).
 */
const SEATS = [[-1, 0], [1, 0], [-1, 1]] as const, BY_THE_EGG = [[-1, 0], [-1, 1], [-1, 2]] as const;
/** The further back, the smaller (`size`, how tall) and the higher (`up`, their feet from the floor's line); in her radii, as all of this. */
const BACK = [{ up: 0, size: 0.92 }, { up: 0.16, size: 0.78 }, { up: 0.3, size: 0.66 }] as const;
/** The first is this far out from her middle, and the next so much further, or as much as the screen has. */
const BESIDE = 1.2, APART = 0.66;
/** Her radius where she rests on Standard's (REST_RADIUS, YumiRingOverlay); Cosmic's says how much room there is (setRest). */
const RESTS = 72;
/** The floor's line under each home's Yumi (YumiHomeStage's pad; FLOOR_BELOW in CosmicHomeYumi). */
const FLOOR: Record<StillLook, number> = { standard: 1.05, "yumi-cosmic": 1.14 };
/* A hatchling's picture is all of it, down to its feet; a companion's is the
   shop's, small in the middle of its paper and as it is worn. */
const CLOSE_CUT = { scale: 1, feet: 1 }, SHOPS_OWN = { scale: 1.5, feet: 0.84 };

type Little = { id: string; form: GrowthStage; picture: HTMLImageElement; mirrored: HTMLImageElement; x: number; y: number; half: number };

const box = (css: string) => {
  const made = document.createElement("div");
  made.style.cssText = css;
  return made;
};
const picture = (src: string) => {
  const image = new Image();
  image.alt = "";
  image.draggable = false;
  image.src = src;
  return image;
};
const fading = (gradient: string) => `-webkit-mask-image:${gradient};mask-image:${gradient}`;
/** The fawn's first picture has the ends of the chain it hangs from along its top edge. */
const CHAINED = /fawn-0\./;
const lay = (image: HTMLImageElement, left: number, top: number, side: number, before = 0) => {
  image.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${side}px;height:${side}px;max-width:none;object-fit:contain;z-index:${before};${CHAINED.test(image.src) ? fading("linear-gradient(transparent 4%,#000 11%)") : ""}`;
};
const POINT = "position:absolute;left:0;top:0;width:0;height:0";

/**
 * Stands her photo behind `canvas`, on which nothing is drawn and which
 * still takes the finger. Resolves once the photo can be shown; fails when it
 * cannot be had, and the page is then as it was.
 */
export async function createStillYumi(canvas: HTMLCanvasElement, options: YumiSceneOptions, first: StillLook): Promise<YumiSceneHandle> {
  let look = first;
  const photo = () => shippedThumbnail(photoName(look));
  const her = picture(photo()), herMirrored = picture(photo());
  await her.decode();
  for (const image of [her, herMirrored]) lay(image, -DRAWN * PHOTO_ACROSS / 2, -DRAWN * PHOTO_ACROSS / 2, DRAWN * PHOTO_ACROSS);

  // Out of the flow from the start: laid in it, it would push down the canvas it is measured from.
  const layer = box("position:absolute");
  layer.dataset.stillYumi = "";
  layer.setAttribute("aria-hidden", "true");
  const home = box("position:absolute;inset:0"), group = box(POINT), mirror = box(POINT);
  const floor = box(`position:absolute;left:0;right:0;display:none;overflow:hidden;opacity:${MIRROR};${fading("linear-gradient(#000,#0007 40%,transparent 92%)")}`);
  const close = picture("");
  close.style.display = "none";
  mirror.append(herMirrored);
  floor.append(mirror);
  group.append(her);
  home.append(floor, group);
  layer.append(home, close);

  const wanted = { x: 0, y: 0, r: DRAWN }, now = { ...wanted };
  let started = false, settled = false, before = 0, looked = 0, written = "";
  let ground: number | null = null;
  let room: number | null = null;
  let little: Little[] = [];
  let egg = false;
  let near: { id: string; x: number; y: number; r: number } | null = null;
  let leftAt = Number.NEGATIVE_INFINITY;
  let held: { x: number; y: number; far: number; onEye: boolean; piece: string | null } | null = null;

  /* The canvas's own place, box and class, so that it comes and goes as she would. */
  const follow = () => {
    if (canvas.parentNode && layer.parentNode !== canvas.parentNode) canvas.before(layer);
    layer.className = canvas.className;
    layer.style.cssText = `position:absolute;left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;width:${canvas.offsetWidth}px;height:${canvas.offsetHeight}px;margin:0;overflow:hidden;pointer-events:none;${fading(canvas.style.maskImage || "none")}`;
    seat();
  };

  const seat = () => {
    const seats = (egg ? BY_THE_EGG : SEATS).slice(0, little.length), last = Math.max(0, ...seats.map(([, back]) => back));
    const apart = last ? Math.min(APART, ((room ?? canvas.offsetWidth / 2 / RESTS) - BESIDE - BACK[last].size / 2) / last) : 0;
    little.forEach((one, nth) => {
      const [side, back] = seats[nth], { up, size } = BACK[back], x = BESIDE + apart * back;
      const cut = one.picture.src.includes("/shop-thumbs/") ? SHOPS_OWN : CLOSE_CUT;
      const tall = size * cut.scale * DRAWN, top = (FLOOR[look] - up) * DRAWN - tall * cut.feet;
      Object.assign(one, { x: side * x, y: FLOOR[look] - up - size / 2, half: size / 2 });
      lay(one.picture, side * x * DRAWN - tall / 2, top, tall, 3 - back);
      // Mirrored where it stands, not at the floor's line.
      lay(one.mirrored, side * x * DRAWN - tall / 2, top + 2 * up * DRAWN, tall, 3 - back);
    });
  };
  /** One that has evolved, or come home from it, is in the form it has now. */
  const grown = () => {
    let changed = false;
    for (const one of little) {
      const form = formOf(one.id);
      if (form === one.form) continue;
      one.form = form;
      one.picture.src = one.mirrored.src = formPicture(one.id, form);
      changed = true;
    }
    if (changed) seat();
  };
  const at = (one: Little) => ({ x: now.x + one.x * now.r, y: now.y + one.y * now.r, half: one.half * now.r });
  const under = (clientX: number, clientY: number, air: number) => {
    const { left, top } = canvas.getBoundingClientRect();
    const x = clientX - left, y = clientY - top;
    return little.find((one) => { const it = at(one); return Math.abs(x - it.x) <= it.half + air && Math.abs(y - it.y) <= it.half + air; })?.id ?? null;
  };
  const moves = !options.reducedMotion && typeof close.animate === "function";
  const fade = (element: HTMLElement, to: 0 | 1, duration: number) => {
    element.style.opacity = String(to);
    if (moves) element.animate([{ opacity: 1 - to }, { opacity: to }], { duration, easing: "ease-in-out" });
  };
  /** All the life a picture has: a hop, at a touch or a syllable. */
  const hop = (strength: number) => {
    if (moves && near) close.animate([{ transform: "none" }, { transform: `translateY(${-14 * strength}px) scale(${1 + 0.03 * strength})` }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  };

  return {
    still: true,
    resting: () => settled && !held,
    frame(time) {
      if (layer.parentNode !== canvas.parentNode) follow();
      if (time - looked > 400) { looked = time; grown(); }
      const by = started && !options.reducedMotion ? Math.min(1, Math.min(Math.max(0, time - before) / 1000, 1 / 30) * GLIDE) : 1;
      before = time;
      started = true;
      settled = true;
      for (const side of ["x", "y", "r"] as const) {
        const left = wanted[side] - now[side];
        if (Math.abs(left) < 0.05) { now[side] = wanted[side]; continue; }
        now[side] += left * by;
        if (Math.abs(left) > 1) settled = false;
      }
      const scale = (now.r / DRAWN).toFixed(4);
      const place = `translate3d(${now.x.toFixed(2)}px,${now.y.toFixed(2)}px,0) scale(${scale})`;
      if (place === written) return;
      written = place;
      group.style.transform = place;
      if (ground !== null) mirror.style.transform = `translate3d(${now.x.toFixed(2)}px,${(ground - now.y).toFixed(2)}px,0) scale(${scale},-${scale})`;
    },
    resize: follow,
    dispose() { layer.remove(); },
    setFilm() {},
    setFocusLevel() {},
    setCosmicLevel(level) {
      const next = level > 0.5 ? "yumi-cosmic" : "standard";
      if (next === look) return;
      look = next;
      her.src = herMirrored.src = photo();
      seat();
    },
    setRest(rest) {
      if (room === (rest?.room ?? null)) return;
      room = rest?.room ?? null;
      seat();
    },
    setScreenAnchor(x, y, r) { wanted.x = x; wanted.y = y; wanted.r = r; },
    resetScreenAnchor() { started = false; },
    setGround(next) {
      ground = next?.kind === "reflection" ? next.floorY : null;
      floor.style.display = ground === null ? "none" : "";
      floor.style.top = `${ground ?? 0}px`;
      floor.style.height = `${MIRROR_DEEP * DRAWN}px`;
      written = "";
    },
    setOutfit(outfit: YumiOutfit) {
      const ids = littleOnes(outfit).slice(0, SEATS.length);
      for (const one of little) if (!ids.includes(one.id)) { one.picture.remove(); one.mirrored.remove(); }
      little = ids.map((id) => {
        const known = little.find((one) => one.id === id);
        if (known) return known;
        const form = formOf(id), src = formPicture(id, form);
        const one: Little = { id, form, picture: picture(src), mirrored: picture(src), x: 0, y: 0, half: 0 };
        // It never moves: today's letters keep off it as they keep off words, not as they ease off a live one.
        one.picture.dataset.yumiProtected = "";
        // Out of the keys' way while the menu is out (YumiRingOverlay.module.css).
        one.picture.dataset.stillPet = one.mirrored.dataset.stillPet = "";
        group.append(one.picture);
        mirror.append(one.mirrored);
        return one;
      });
      seat();
    },
    async catchUp() { grown(); },
    // The egg itself is EggAtHome's picture; here it only needs its room.
    setBeside(beside) {
      if (egg === !!beside) return;
      egg = !!beside;
      seat();
    },
    petUnder: (x, y) => under(x, y, 0),
    pieceUnder: (x, y) => under(x, y, 8),
    /* Up close it is the picture of that one alone, and hers and theirs are gone meanwhile. */
    lookClosely(piece) {
      // Its canvas is about to be moved, or has just been: with it before the page is painted.
      queueMicrotask(follow);
      if (piece) {
        const { id, x, y, r } = piece;
        if (near?.id !== id) {
          close.src = formPicture(id, formOf(id));
          fade(close, 1, COMES_MS);
        }
        if (!near) fade(home, 0, COMES_MS);
        near = { id, x, y, r };
        lay(close, x - r, y - r, r * 2);
      } else if (near) {
        near = null;
        leftAt = performance.now();
        fade(close, 0, GOES_MS);
        fade(home, 1, GOES_MS);
      }
      return true;
    },
    closeness: () => (near ? 1 : moves ? Math.max(0, 1 - (performance.now() - leftAt) / GOES_MS) : 0),
    stirPiece: (_, strength = 1) => hop(strength),
    greetPiece: () => hop(1),
    speakPiece: (_, strength) => hop(strength * 0.5),
    // Looked after (Chi, 2026-12-31): a picture can hop, and turn over; no more.
    performPiece(id, move, after = 0) {
      if (!near) {
        // On the home: whoever it is jumps where it stands, twice for a welcome.
        const one = little.find((one) => one.id === id);
        if (!one || !moves) return false;
        const up = -0.3 * one.half * now.r;
        for (const picture of [one.picture, one.mirrored]) picture.animate([{ transform: "none" }, { transform: `translateY(${picture === one.picture ? up : -up}px)` }, { transform: "none" }], { duration: 300, delay: after * 1000, easing: "ease-out", iterations: move === "leap" ? 2 : 1 });
        return true;
      }
      if (moves && (move === "spin" || move === "flip")) close.animate([{ transform: "none" }, { transform: `translateY(${-near.r * 0.2}px) rotate${move === "spin" ? "Y" : "X"}(180deg)` }, { transform: `rotate${move === "spin" ? "Y" : "X"}(360deg)` }], { duration: 900, easing: "ease-in-out" });
      else hop(1);
      return true;
    },
    mouthOf(id) {
      if (near?.id !== id) {
        const one = near ? undefined : little.find((one) => one.id === id);
        if (!one) return null;
        const { left, top } = canvas.getBoundingClientRect(), it = at(one), x = left + it.x, y = top + it.y;
        return { x, y: y - it.half * 0.2, hx: x, hy: y - it.half * 0.4, r: it.half * 0.5 };
      }
      const { left, top } = canvas.getBoundingClientRect(), x = left + near.x, y = top + near.y - near.r * 0.35;
      return { x, y: y + near.r * 0.2, hx: x, hy: y, r: near.r * 0.45 };
    },
    pieceDrawn(id) {
      const one = little.find((one) => one.id === id);
      return !!one?.picture.complete && one.picture.naturalWidth > 0;
    },
    pointerDown(x, y) {
      const { left, top } = canvas.getBoundingClientRect();
      held = { x, y, far: 0, onEye: Math.hypot(x - left - now.x, y - top - now.y) < now.r * 0.6, piece: under(x, y, 8) };
    },
    pointerMove(x, y) { if (held) held.far = Math.max(held.far, Math.hypot(x - held.x, y - held.y)); },
    pointerUp() {
      const was = held;
      held = null;
      if (!was) return;
      if (was.far < TAP) options.onTap?.(was.onEye ? null : was.piece);
      else if (was.onEye && was.far > PULL) options.onPullOpen?.();
    },
    pointerCancel() { held = null; },
    lungeAt: () => false,
    isLunging: () => false,
    eyeScreenPosition: () => ({ x: now.x, y: now.y }),
    getState: () => ({ blink: 0, stretch: 1, pull: 0, dragging: false, lunging: null }),
  };
}
