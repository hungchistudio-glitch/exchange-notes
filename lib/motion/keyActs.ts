/* =========================================================
   Keys whose icon acts out the word (Chi, 2026-11-30)

   From a portfolio clip Chi sent: each pill's hand-drawn icon *does* its
   word — Back's squiggle flings out into a long line, Work's hammer knocks
   the letters askew, About's eyes look at you. Here, on press (and on
   hover where there is a real pointer), on the landing and in Standard:

   - back    the arrow flinches and a hand-drawn line is flung out to the
             left from it, drawn and gone in ~0.5s.
   - keep    the bookmark drops in from above and lands on the letters,
             which squash under it and spring back one after another.
   - listen  sound leaves the ▶ as three rings, and the letters (if any)
             hop in reading order, as if the sound passed through them.
   - delete  the bin swings like a hammer and the letters are knocked
             askew, each its own way, then settle.
   - start   the letters run up in a wave toward the way in.

   A key opts in with data-act="…"; its icon carries data-act-icon and its
   words are split by <ActText> (components/motion/ActText.tsx). One
   listener for the whole document (components/motion/KeyActs.tsx). All of
   it is Web Animations on transform and opacity, plus one short-lived SVG
   for the flung line and the rings; nothing runs while the key is still.
   Cosmic keeps its own keys, and reduced motion gets none of it.
   ========================================================= */

export type KeyAct = "back" | "keep" | "listen" | "delete" | "start";

const ACTS: readonly KeyAct[] = ["back", "keep", "listen", "delete", "start"];

export function isKeyAct(value: string | undefined): value is KeyAct {
  return ACTS.includes(value as KeyAct);
}

const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Whether this key may act here: Standard or the landing, motion allowed. */
export function mayAct(key: Element): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const cosmic = document.documentElement.dataset.interfaceMode === "yumi-cosmic";
  // The landing is its own palette whatever the account's look.
  return !cosmic || Boolean(key.closest("[data-landing-page]"));
}

const running = new WeakMap<Element, number>();

/** Plays the key's act, at most once per 450ms per key. */
export function playKeyAct(key: HTMLElement, act: KeyAct, now = performance.now()) {
  const last = running.get(key) ?? -Infinity;
  if (now - last < 450) return;
  running.set(key, now);

  const icon = key.querySelector<SVGElement | HTMLElement>("[data-act-icon]");
  const letters = Array.from(key.querySelectorAll<HTMLElement>("[data-act-letter]"));

  switch (act) {
    case "back":
      icon?.animate(
        [
          { transform: "translateX(0) rotate(0)" },
          { transform: "translateX(-5px) rotate(-8deg)", offset: 0.25 },
          { transform: "translateX(2px) rotate(2deg)", offset: 0.6 },
          { transform: "translateX(0) rotate(0)" },
        ],
        { duration: 420, easing: OUT },
      );
      flingLine(icon ?? key, -1);
      break;

    case "keep":
      icon?.animate(
        [
          { transform: "translateY(-16px) scale(0.9)", opacity: 0 },
          { transform: "translateY(2px) scale(1.1, 0.85)", opacity: 1, offset: 0.45 },
          { transform: "translateY(0) scale(1)", opacity: 1 },
        ],
        { duration: 420, easing: OUT },
      );
      letters.forEach((letter, i) => {
        letter.animate(
          [
            { transform: "scale(1, 1)" },
            { transform: "translateY(2px) scale(1.12, 0.72)", offset: 0.35 },
            { transform: "scale(1, 1)" },
          ],
          { duration: 380, delay: 150 + i * 22, easing: SPRING },
        );
      });
      break;

    case "listen":
      icon?.animate(
        [{ transform: "scale(1)" }, { transform: "scale(0.86)", offset: 0.3 }, { transform: "scale(1)" }],
        { duration: 320, easing: SPRING },
      );
      soundRings(icon ?? key);
      letters.forEach((letter, i) => {
        letter.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-5px)", offset: 0.4 },
            { transform: "translateY(0)" },
          ],
          { duration: 300, delay: 90 + i * 35, easing: OUT },
        );
      });
      break;

    case "delete":
      if (icon) {
        icon.style.transformOrigin = "80% 90%";
        icon.animate(
          [
            { transform: "rotate(0)" },
            { transform: "rotate(-38deg)", offset: 0.35 },
            { transform: "rotate(14deg)", offset: 0.55 },
            { transform: "rotate(-4deg)", offset: 0.75 },
            { transform: "rotate(0)" },
          ],
          { duration: 520, easing: "ease-out" },
        );
      }
      // Knocked: each letter its own way at the hammer's strike, then settles.
      letters.forEach((letter, i) => {
        const x = (Math.random() * 2 - 1) * 3;
        const y = -2 - Math.random() * 4;
        const r = (Math.random() * 2 - 1) * 14;
        letter.animate(
          [
            { transform: "translate(0, 0) rotate(0)" },
            { transform: `translate(${x}px, ${y}px) rotate(${r}deg)`, offset: 0.3 },
            { transform: `translate(${-x / 3}px, 0) rotate(${-r / 3}deg)`, offset: 0.65 },
            { transform: "translate(0, 0) rotate(0)" },
          ],
          { duration: 520, delay: 170 + i * 8, easing: "ease-out" },
        );
      });
      if (!letters.length) soundRings(icon ?? key, true);
      break;

    case "start":
      icon?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(5px)", offset: 0.4 }, { transform: "translateX(0)" }],
        { duration: 380, easing: OUT },
      );
      letters.forEach((letter, i) => {
        letter.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-4px) rotate(-4deg)", offset: 0.4 },
            { transform: "translateY(0)" },
          ],
          { duration: 340, delay: i * 30, easing: OUT },
        );
      });
      break;
  }
}

const SVG_NS = "http://www.w3.org/2000/svg";

function overlay(width: number, height: number, left: number, top: number) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("aria-hidden", "true");
  Object.assign(svg.style, {
    position: "fixed",
    left: `${left}px`,
    top: `${top}px`,
    pointerEvents: "none",
    zIndex: "200",
    overflow: "visible",
    color: getComputedStyle(document.body).color,
  });
  document.body.appendChild(svg);
  return svg;
}

/** A hand-drawn line flung out of the icon, drawn and then gone. */
function flingLine(from: Element, direction: -1 | 1) {
  const box = from.getBoundingClientRect();
  const length = Math.min(140, Math.max(80, window.innerWidth * 0.25));
  const y = box.top + box.height / 2;
  const x0 = direction < 0 ? box.left : box.right;
  const left = direction < 0 ? x0 - length - 8 : x0;
  const svg = overlay(length + 8, 24, left, y - 12);
  const path = document.createElementNS(SVG_NS, "path");
  // A slightly wobbly stroke, as the pen would make it, with an arrowhead.
  const a = direction < 0 ? length + 8 : 0;
  const b = direction < 0 ? 4 : length + 4;
  const mid = (a + b) / 2;
  const head = direction < 0 ? `M ${b + 7} 6 L ${b} 12 L ${b + 7} 18` : `M ${b - 7} 6 L ${b} 12 L ${b - 7} 18`;
  path.setAttribute("d", `M ${a} 12 C ${mid + 20 * direction} 9, ${mid - 18 * direction} 15, ${b} 12 ${head}`);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  const total = path.getTotalLength?.() ?? length + 30;
  path.style.strokeDasharray = String(total);
  const animation = path.animate(
    [
      { strokeDashoffset: total, opacity: 1 },
      { strokeDashoffset: 0, opacity: 1, offset: 0.55 },
      { strokeDashoffset: -total * 0.2, opacity: 0 },
    ],
    { duration: 560, easing: OUT },
  );
  const remove = () => svg.remove();
  animation.finished.then(remove, remove);
}

/** Rings of sound (or the dust of a blow) leaving an icon. */
function soundRings(from: Element, dust = false) {
  const box = from.getBoundingClientRect();
  const size = 64;
  const svg = overlay(size, size, box.left + box.width / 2 - size / 2, box.top + box.height / 2 - size / 2);
  for (let i = 0; i < 3; i += 1) {
    const ring = document.createElementNS(SVG_NS, "circle");
    ring.setAttribute("cx", String(size / 2));
    ring.setAttribute("cy", String(size / 2));
    ring.setAttribute("r", "10");
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", "currentColor");
    ring.setAttribute("stroke-width", dust ? "1" : "1.4");
    ring.style.transformOrigin = "50% 50%";
    svg.appendChild(ring);
    ring.animate(
      [
        { transform: "scale(0.8)", opacity: 0.55 },
        { transform: `scale(${dust ? 2 : 2.8})`, opacity: 0 },
      ],
      { duration: 620, delay: i * 120, easing: OUT, fill: "backwards" },
    );
  }
  window.setTimeout(() => svg.remove(), 1_000);
}

/* =========================================================
   A row in a list of places, pressed (Chi, 2026-11-30: 點到哪個按鈕應該要有
   所反應 — 圖示演出＋液態漫開)

   Three things at once, ~0.33s, before the page changes:
   - a wash of celadon spreads from where the finger landed until it fills
     the row, as water does on paper;
   - the icon's tile squashes like jelly and springs back;
   - the icon does what it names: the book opens and turns, the cap is
     tossed, the note's corner lifts, the microphone sends sound, the
     compass needle swings round, the knife and fork cross, a friend
     waves, the bag hops, a device shakes.
   ========================================================= */

export type RowAct =
  | "vocabulary"
  | "review"
  | "notes"
  | "pronunciation"
  | "discover"
  | "menu"
  | "friends"
  | "shop"
  | "help"
  | "devices";

/** How long a row's act is given before the page changes. */
export const ROW_ACT_MS = 330;

const ICON_ACTS: Record<RowAct, { frames: Keyframe[]; origin?: string; ms?: number }> = {
  vocabulary: {
    frames: [
      { transform: "perspective(60px) rotateY(0)" },
      { transform: "perspective(60px) rotateY(-150deg)", offset: 0.5 },
      { transform: "perspective(60px) rotateY(-360deg)" },
    ],
  },
  review: {
    frames: [
      { transform: "translateY(0) rotate(0)" },
      { transform: "translateY(-11px) rotate(-22deg)", offset: 0.45 },
      { transform: "translateY(1px) rotate(4deg)", offset: 0.8 },
      { transform: "translateY(0) rotate(0)" },
    ],
  },
  notes: {
    origin: "0% 100%",
    frames: [
      { transform: "rotate(0) skewX(0)" },
      { transform: "rotate(-10deg) skewX(-6deg)", offset: 0.4 },
      { transform: "rotate(3deg) skewX(2deg)", offset: 0.75 },
      { transform: "rotate(0) skewX(0)" },
    ],
  },
  pronunciation: {
    frames: [{ transform: "scale(1)" }, { transform: "scale(0.85)", offset: 0.3 }, { transform: "scale(1)" }],
  },
  discover: {
    ms: 520,
    frames: [{ transform: "rotate(0)" }, { transform: "rotate(400deg)", offset: 0.7 }, { transform: "rotate(360deg)" }],
  },
  menu: {
    frames: [
      { transform: "rotate(0)" },
      { transform: "rotate(-18deg) scale(1.08)", offset: 0.3 },
      { transform: "rotate(14deg)", offset: 0.6 },
      { transform: "rotate(0)" },
    ],
  },
  friends: {
    origin: "50% 100%",
    frames: [
      { transform: "rotate(0)" },
      { transform: "rotate(-14deg)", offset: 0.25 },
      { transform: "rotate(12deg)", offset: 0.5 },
      { transform: "rotate(-8deg)", offset: 0.75 },
      { transform: "rotate(0)" },
    ],
  },
  shop: {
    origin: "50% 100%",
    frames: [
      { transform: "translateY(0) scale(1)" },
      { transform: "translateY(1px) scale(1.15, 0.8)", offset: 0.2 },
      { transform: "translateY(-9px) scale(0.92, 1.1)", offset: 0.5 },
      { transform: "translateY(0) scale(1)" },
    ],
  },
  help: {
    frames: [
      { transform: "translateY(0) rotate(0)" },
      { transform: "translateY(-10px) rotate(18deg)", offset: 0.45 },
      { transform: "translateY(0) rotate(0)" },
    ],
  },
  devices: {
    frames: [
      { transform: "translateX(0)" },
      { transform: "translateX(-3px) rotate(-6deg)", offset: 0.2 },
      { transform: "translateX(3px) rotate(6deg)", offset: 0.4 },
      { transform: "translateX(-2px) rotate(-3deg)", offset: 0.6 },
      { transform: "translateX(0)" },
    ],
  },
};

/** Whether a row may act: everywhere, Cosmic included, unless motion is reduced. */
export function mayRowAct(): boolean {
  return typeof window !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function playRowAct(row: HTMLElement, act: RowAct, point?: { x: number; y: number }) {
  /* Cosmic washes in ice light instead of celadon (Chi, 2026-11-30). */
  const cosmic = document.documentElement.dataset.interfaceMode === "yumi-cosmic";
  const box = row.getBoundingClientRect();
  const x = (point?.x ?? box.left + box.width * 0.2) - box.left;
  const y = (point?.y ?? box.top + box.height / 2) - box.top;

  // The wash: a circle from the finger, big enough to reach every corner.
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const wash = document.createElement("span");
  wash.setAttribute("aria-hidden", "true");
  Object.assign(wash.style, {
    position: "absolute",
    left: `${x - reach}px`,
    top: `${y - reach}px`,
    width: `${reach * 2}px`,
    height: `${reach * 2}px`,
    borderRadius: "50%",
    background: cosmic
      ? "radial-gradient(circle, #7ed6ff40 0%, #b8e8e526 55%, #b8e8e50f 100%)"
      : "radial-gradient(circle, #2f7d6b2e 0%, #2f7d6b1f 60%, #2f7d6b14 100%)",
    boxShadow: cosmic ? "inset 0 0 24px #7ed6ff33" : "none",
    pointerEvents: "none",
    zIndex: "0",
  });
  if (getComputedStyle(row).position === "static") row.style.position = "relative";
  row.style.overflow = "hidden";
  row.prepend(wash);
  const spread = wash.animate(
    [
      { transform: "scale(0)", opacity: 1, borderRadius: "50%" },
      { transform: "scale(1)", opacity: 1, offset: 0.7 },
      { transform: "scale(1)", opacity: 0 },
    ],
    { duration: 620, easing: OUT },
  );
  const removeWash = () => wash.remove();
  spread.finished.then(removeWash, removeWash);

  const tile = row.querySelector<HTMLElement>("[data-act-tile]");
  tile?.animate(
    [
      { transform: "scale(1, 1)" },
      { transform: "scale(1.14, 0.82)", offset: 0.25 },
      { transform: "scale(0.94, 1.08)", offset: 0.55 },
      { transform: "scale(1, 1)" },
    ],
    { duration: 420, easing: "ease-out" },
  );

  const icon = row.querySelector<SVGElement>("[data-act-icon]");
  const spec = ICON_ACTS[act] as (typeof ICON_ACTS)[RowAct] | undefined;
  if (icon && spec) {
    if (spec.origin) icon.style.transformOrigin = spec.origin;
    icon.animate(spec.frames, { duration: spec.ms ?? 440, easing: OUT });
  }
  if (act === "pronunciation") soundRings(icon ?? row);
}
