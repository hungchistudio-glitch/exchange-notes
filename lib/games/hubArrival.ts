import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   Into the games from Home's key (Chi, 2026-12-02: 開啟遊戲選項頁的動畫
   可以做的更好; 從遊戲鍵展開, 夜之遊樂場點燈, 收藏卡的燙金光澤)

   從遊戲鍵展開 — the game pad on Home's key flies to the sign and opens
   into the three games as a hand of cards: their backs fan out under the
   sign, then each is dealt to its place and turns into its card as it
   lands, with a card's tap on the table.

   The lights and the foil are the stylesheet's (GamesHub.module.css,
   [data-lit]); this file holds the deal and the cards' tilt under a finger.

   The key leaves a note (where it was, and when) for the hub to read once;
   without one — a link, a reload, the back button — the cards come in
   their own ways, as before. Transforms and opacity only; any touch lands
   everything at once.
   ========================================================= */

const NOTE = "exchange-notes:games-from-key";
/** A note older than this is from some other visit. */
const NOTE_LIFE_MS = 4_000;

type Box = { x: number; y: number; w: number; h: number };

/** Home's key writes the same note inline (HomeHangyumiKey), to stay out of Home's first load. */
export function noteGamesFromKey(key: Element) {
  const box = key.getBoundingClientRect();
  try {
    window.sessionStorage.setItem(NOTE, JSON.stringify({ x: box.left, y: box.top, w: box.width, h: box.height, at: Date.now() }));
  } catch {
    /* Without storage the hub simply comes in its own way. */
  }
}

export function takeGamesFromKey(): Box | null {
  try {
    const raw = window.sessionStorage.getItem(NOTE);
    window.sessionStorage.removeItem(NOTE);
    if (!raw) return null;
    const note = JSON.parse(raw) as Box & { at: number };
    if (!(Date.now() - note.at < NOTE_LIFE_MS)) return null;
    return note;
  } catch {
    return null;
  }
}

/** One transform list for a card in the hand and in the air. */
function pose(x: number, y: number, tilt: number, turn: number, scale: number) {
  return `perspective(1200px) translate(${x}px, ${y}px) rotate(${tilt}deg) rotateY(${turn}deg) scale(${scale})`;
}

/** A spring with one soft overshoot, for things that land. */
const SETTLE = "linear(0, 0.13 7%, 0.48 17%, 0.86 29%, 1.04 40%, 1.07 47%, 1.04 58%, 1 72%, 0.995 85%, 1)";

/**
 * The deal. `pad` is the hub's own game-pad mark (hidden until now), `sign`
 * the hub's title, `cards` the three cards in order. Calls `done` once the
 * last card is down (or at once, on a touch).
 */
export function playDeal({ from, pad, sign, cards, done }: {
  from: Box;
  pad: HTMLElement;
  sign: HTMLElement;
  cards: HTMLElement[];
  done: () => void;
}): () => void {
  const animations: Animation[] = [];
  const timers: number[] = [];
  const play = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    const a = el.animate?.(frames, options);
    if (a) animations.push(a);
    return a;
  };
  const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
  const layer = document.createElement("div");
  layer.setAttribute("data-games-deal", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "40", pointerEvents: "none", overflow: "visible" });
  document.body.appendChild(layer);
  let finished = false;

  const signBox = sign.getBoundingClientRect();
  // Held in the middle of the screen, under the sign, wherever the sign sits.
  const hand = { x: window.innerWidth / 2, y: signBox.bottom + 74 };

  /* The cards are hidden until each is dealt. */
  const hidden = cards.map((card) =>
    play(card, [{ opacity: 0 }, { opacity: 0 }], { duration: 10_000, fill: "both" }),
  );

  /* The pad: from Home's key to under the sign, turning once. */
  const padSize = Math.max(from.w, from.h);
  Object.assign(pad.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: `${padSize}px`,
    height: `${padSize}px`,
    margin: `${-padSize / 2}px`,
    zIndex: "41",
    display: "block",
  });
  const PAD = 440;
  play(
    pad,
    [
      { translate: `${from.x + from.w / 2}px ${from.y + from.h / 2}px`, scale: "1", rotate: "0deg", opacity: 1 },
      { translate: `${(from.x + hand.x) / 2}px ${Math.min(from.y, hand.y) - 30}px`, scale: "1.5", rotate: "-8deg", opacity: 1, offset: 0.5 },
      { translate: `${hand.x}px ${hand.y}px`, scale: "1.8", rotate: "0deg", opacity: 1 },
    ],
    { duration: PAD, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "both" },
  );
  // It opens into the hand: a glow, and it is gone.
  play(pad, [{ opacity: 1, scale: "1.8", filter: "brightness(1)" }, { opacity: 0, scale: "2.4", filter: "brightness(2.2)" }], {
    duration: 260,
    delay: PAD,
    easing: "ease-out",
    fill: "forwards",
  });

  /* The backs: each the card itself in miniature, face down, fanned. */
  const FAN = PAD + 40;
  const backs = cards.map((card, i) => {
    const box = card.getBoundingClientRect();
    const look = getComputedStyle(card);
    const back = document.createElement("div");
    const w = box.width;
    const h = box.height;
    Object.assign(back.style, {
      position: "absolute",
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${w}px`,
      height: `${h}px`,
      borderRadius: look.borderRadius,
      background: look.backgroundImage !== "none" ? look.backgroundImage : look.backgroundColor,
      boxShadow: `${look.boxShadow}, 0 18px 30px -16px #000a`,
      overflow: "hidden",
      transformOrigin: "50% 100%",
    });
    const accent = look.getPropertyValue("--card-accent").trim() || "#e9b54d";
    // A card's back: a double frame in the game's metal, a fine lattice,
    // and its mark in a lit medallion in the middle.
    const frame = document.createElement("span");
    Object.assign(frame.style, {
      position: "absolute",
      inset: "8px",
      borderRadius: `calc(${look.borderRadius} - 7px)`,
      border: `1.5px solid ${accent}cc`,
      boxShadow: `inset 0 0 0 3px #0000, inset 0 0 0 4px ${accent}55, 0 0 14px ${accent}22`,
      background: `repeating-linear-gradient(45deg, ${accent}0f 0 1px, #0000 1px 10px), repeating-linear-gradient(-45deg, ${accent}0f 0 1px, #0000 1px 10px)`,
    });
    back.appendChild(frame);
    const medallion = document.createElement("span");
    const size = Math.min(h * 0.62, 96);
    Object.assign(medallion.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: `${size}px`,
      height: `${size}px`,
      translate: "-50% -50%",
      borderRadius: "50%",
      border: `1.5px solid ${accent}`,
      background: `radial-gradient(circle, ${accent}38, ${accent}08 62%, #0000 70%)`,
      boxShadow: `0 0 22px ${accent}55, inset 0 0 12px ${accent}33`,
      display: "grid",
      placeItems: "center",
    });
    const art = card.querySelector("[data-card-art]");
    if (art) {
      const mark = art.cloneNode(true) as HTMLElement;
      Object.assign(mark.style, { scale: "1.25", filter: `drop-shadow(0 0 6px ${accent}aa)` });
      medallion.appendChild(mark);
    }
    back.appendChild(medallion);
    layer.appendChild(back);

    // Small, under the sign, fanned like a hand: -1, 0, 1. One transform
    // list throughout, so every step between them is a true turn.
    const side = i - (cards.length - 1) / 2;
    const scale = Math.min(0.4, 132 / w);
    const at = { x: hand.x - (box.left + w / 2) + side * w * scale * 0.62, y: hand.y - (box.top + h) + h * scale * 0.9 + Math.abs(side) * 8 };
    const fanned = pose(at.x, at.y, side * 16, 0, scale);
    const closed = pose(hand.x - (box.left + w / 2), hand.y - (box.top + h) + h * scale * 0.9, 0, 0, scale * 0.6);
    play(back, [{ transform: closed, opacity: 0 }, { transform: fanned, opacity: 1 }], {
      duration: 320,
      delay: FAN,
      easing: SETTLE,
      fill: "both",
    });
    return { back, card, fanned };
  });
  later(FAN, () => interfaceSounds.leaf(0.6));

  /* Dealt, one by one, each turning into its card as it lands. */
  const DEAL = FAN + 420;
  const GAP = 150;
  const FLY = 560;
  backs.forEach(({ back, card, fanned }, i) => {
    const start = DEAL + i * GAP;
    /* Flown over its place, lowered, and turned over onto it: the back
       goes edge on as it lands, and the card's face comes round from
       there, so the two are never seen at once. */
    play(
      back,
      [
        // Turned about its foot in the hand, about its middle in the air.
        { transform: fanned, transformOrigin: "50% 100%" },
        { transform: pose(0, -26, (i - (cards.length - 1) / 2) * -2, 0, 1.03), transformOrigin: "50% 50%", offset: 0.62 },
        { transform: pose(0, -6, 0, 40, 1.01), transformOrigin: "50% 50%", offset: 0.82 },
        { transform: pose(0, 0, 0, 90, 1), transformOrigin: "50% 50%" },
      ],
      { duration: FLY, delay: start, easing: "cubic-bezier(0.3, 0, 0.25, 1)", fill: "both" },
    );
    later(start + FLY, () => {
      if (finished) return;
      back.style.visibility = "hidden";
      hidden[i]?.cancel();
      card.animate?.(
        [
          { transform: "perspective(1200px) rotateY(-90deg) scale(1)" },
          { transform: "perspective(1200px) rotateY(6deg) scale(1.006)", offset: 0.7 },
          { transform: "perspective(1200px) rotateY(0deg) scale(1)" },
        ],
        { duration: 300, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
      );
      interfaceSounds.land(1, false);
    });
  });

  const end = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener("pointerdown", end, true);
    window.removeEventListener("keydown", end, true);
    timers.forEach((timer) => window.clearTimeout(timer));
    animations.forEach((a) => a.cancel());
    pad.style.display = "none";
    layer.remove();
    done();
  };
  window.addEventListener("pointerdown", end, true);
  window.addEventListener("keydown", end, true);
  later(DEAL + (cards.length - 1) * GAP + FLY + 340, end);
  return end;
}

/**
 * A card leans toward the finger or pointer over it and its foil follows
 * (the stylesheet draws both from --rx, --ry, --foil-x and --foil-y).
 */
export function bindCardTilt(root: HTMLElement): () => void {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
  const MAX = 7;
  let held: HTMLElement | null = null;
  const lean = (card: HTMLElement, x: number, y: number) => {
    const box = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (x - box.left) / box.width));
    const py = Math.max(0, Math.min(1, (y - box.top) / box.height));
    card.dataset.tilting = "";
    card.style.setProperty("--ry", `${((px - 0.5) * 2 * MAX).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${((0.5 - py) * 2 * MAX * 0.7).toFixed(2)}deg`);
    card.style.setProperty("--foil-x", `${(px * 100).toFixed(1)}%`);
    card.style.setProperty("--foil-y", `${(py * 100).toFixed(1)}%`);
  };
  const rest = (card: HTMLElement | null) => {
    if (!card) return;
    delete card.dataset.tilting;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
    card.style.removeProperty("--foil-x");
    card.style.removeProperty("--foil-y");
  };
  const cardAt = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>("[data-tilt-card]") : null);
  const onMove = (event: PointerEvent) => {
    const card = event.pointerType === "mouse" ? cardAt(event.target) : held;
    if (held && held !== card) rest(held);
    if (event.pointerType === "mouse" && card !== held) {
      rest(held);
      held = card;
    }
    if (card) lean(card, event.clientX, event.clientY);
  };
  const onDown = (event: PointerEvent) => {
    const card = cardAt(event.target);
    if (!card) return;
    rest(held);
    held = card;
    lean(card, event.clientX, event.clientY);
  };
  const onUp = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") {
      rest(held);
      held = null;
    }
  };
  const onLeave = () => {
    rest(held);
    held = null;
  };
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  root.addEventListener("pointerleave", onLeave);
  return () => {
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    root.removeEventListener("pointerleave", onLeave);
    rest(held);
  };
}
