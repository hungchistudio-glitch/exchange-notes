"use client";

import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";

import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import { borrowText } from "@/lib/motion/borrowText";
import { scramble } from "@/lib/motion/scramble";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   A review beginning (Chi, 2026-12-02: 複習頁開場; all four; "要做就要做
   高級且寫實", "要做就要做細緻完美")

     0.00 s  聚光燈對焦 — the page dims round the card's place and a warm
             light falls on it from above, as on a table under a lamp.
     0.05 s  Yumi 發牌 — today's cards come down as a real deck: a stack
             with thickness, its paper edges showing, its shadow tightening
             as it lands. Yumi comes down over it.
     0.20 s  進度軌道點火 — a gold star draws an orbit round "1 / N" while N
             counts up from 0, and a light runs along the progress bar.
     0.75 s  She draws the top card: it lifts toward her, turns over once in
             the air — its back, Yumi's mark on a dark ground, showing as it
             passes — and comes down in the middle with a little give. The
             rest of the deck goes under it. Out of focus while it flies, it
             comes sharp as it lands; the word on it decodes.
     2.2  s  The lamp goes back to the room.

   The real card is the one that flies (its own `transform`, with a back
   drawn in step with it, each face shown only while it is the one turned
   toward the reader), so what lands is the card to answer. Everything else is laid over
   the page with pointer-events off. A tap anywhere finishes it at once; it
   never holds the card back from an answer. Cosmic plays after its own
   launch rings, in ice. Reduced motion: none of it.

   The grade keys rising like piano keys are the page's own, on every turn
   (app/globals.css, [data-review-grade]).
   ========================================================= */

const GOLD = "#8bc4df";
const ICE = "#b8e8e5";

/** A spring with one soft overshoot, for things that land. */
const SETTLE = "linear(0, 0.13 7%, 0.48 17%, 0.86 29%, 1.04 40%, 1.07 47%, 1.04 58%, 1 72%, 0.995 85%, 1)";

const subscribeNothing = () => () => {};

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if ((node as Text).nodeValue?.trim()) out.push(node as Text);
  }
  return out;
}

export default function ReviewOpening({
  cardRef,
  total,
  cosmic,
}: {
  cardRef: RefObject<HTMLElement | null>;
  total: number;
  cosmic: boolean;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const yumiRef = useRef<HTMLDivElement>(null);
  /* A portal needs the page: nothing on the server or the hydrating pass. */
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const layer = layerRef.current;
    const yumi = yumiRef.current;
    if (!card || !layer || !yumi) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      layer.style.display = "none";
      return;
    }
    /* Shown again on React's second development mount, which follows a
       cleanup that put it away; and what that first run drew is cleared. */
    layer.style.display = "";
    for (const child of Array.from(layer.children)) if (child !== yumi) child.remove();

    const ink = cosmic ? ICE : GOLD;
    const animations: Animation[] = [];
    const timers: number[] = [];
    const frames = new Set<number>();
    const restores: (() => void)[] = [];
    let ended = false;
    const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const a = el.animate?.(keyframes, options);
      if (a) animations.push(a);
      return a;
    };
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const add = <T extends HTMLElement>(el: T, style: Partial<CSSStyleDeclaration>) => {
      Object.assign(el.style, style);
      layer.appendChild(el);
      return el;
    };

    /* Cosmic's launch rings have the first 0.7 s. */
    const lead = cosmic ? 520 : 0;
    const box = card.getBoundingClientRect();
    const radius = 28;
    const cx = box.left + box.width / 2;

    /* ── 聚光燈對焦: the room dims, a lamp over the card ──── */
    const scrim = add(document.createElement("i"), {
      position: "absolute",
      inset: "0",
      background: `radial-gradient(ellipse ${box.width * 0.78}px ${box.height * 0.72}px at ${cx}px ${box.top + box.height / 2}px, transparent 0, transparent 62%, ${
        cosmic ? "rgb(0 0 0 / 0.42)" : "rgb(27 43 64 / 0.16)"
      } 100%)`,
      opacity: "0",
    });
    play(scrim, [{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], {
      duration: 2500,
      delay: lead,
      easing: "ease-in-out",
      fill: "both",
    });
    const lampTop = Math.max(0, box.top - 260);
    const lamp = add(document.createElement("i"), {
      position: "absolute",
      left: `${cx - box.width * 0.75}px`,
      top: `${lampTop}px`,
      width: `${box.width * 1.5}px`,
      height: `${box.top + box.height - lampTop}px`,
      clipPath: "polygon(42% 0, 58% 0, 100% 100%, 0 100%)",
      background: cosmic
        ? `linear-gradient(180deg, ${ICE}00, ${ICE}26 30%, ${ICE}14 100%)`
        : "linear-gradient(180deg, #e4f6ff00, #d4f0fe4a 30%, #c9edff22 100%)",
      maskImage: "linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)",
      webkitMaskImage: "linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)",
      filter: "blur(6px)",
      mixBlendMode: cosmic ? "plus-lighter" : "normal",
      opacity: "0",
    });
    play(lamp, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], {
      duration: 2500,
      delay: lead,
      easing: "ease-in-out",
      fill: "both",
    });
    // The pool of light the lamp leaves on the table round the card.
    const pool = add(document.createElement("i"), {
      position: "absolute",
      left: `${box.left - 24}px`,
      top: `${box.top - 18}px`,
      width: `${box.width + 48}px`,
      height: `${box.height + 48}px`,
      borderRadius: `${radius + 22}px`,
      background: cosmic
        ? `radial-gradient(ellipse at 50% 35%, ${ICE}1f, ${ICE}00 70%)`
        : "radial-gradient(ellipse at 50% 35%, #e2f5ff66, #e2f5ff00 70%)",
      opacity: "0",
    });
    play(pool, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], {
      duration: 2500,
      delay: lead,
      easing: "ease-in-out",
      fill: "both",
    });

    /* ── Yumi 發牌: the deck ─────────────────────────────── */
    const DROP = lead + 60;
    const count = Math.max(2, Math.min(7, total));
    /* The deck and its shadow lie on the table *under* the card, in the
       page beside it rather than in the overlay, so the drawn card comes
       down on top of the rest of the deck as a card would. */
    const table = card.parentElement;
    const under = document.createElement("div");
    under.setAttribute("aria-hidden", "true");
    Object.assign(under.style, {
      position: "absolute",
      left: `${card.offsetLeft}px`,
      top: `${card.offsetTop}px`,
      width: `${card.offsetWidth}px`,
      height: `${card.offsetHeight}px`,
      pointerEvents: "none",
      zIndex: "0",
    });
    const was = {
      tablePosition: table?.style.position ?? "",
      cardPosition: card.style.position,
      cardZ: card.style.zIndex,
    };
    if (table && getComputedStyle(table).position === "static") table.style.position = "relative";
    if (getComputedStyle(card).position === "static") card.style.position = "relative";
    card.style.zIndex = "1";
    table?.insertBefore(under, card);
    restores.push(() => {
      under.remove();
      if (table) table.style.position = was.tablePosition;
      card.style.position = was.cardPosition;
      card.style.zIndex = was.cardZ;
    });
    const lay = <T extends HTMLElement>(el: T, style: Partial<CSSStyleDeclaration>) => {
      Object.assign(el.style, style);
      under.appendChild(el);
      return el;
    };
    // Its shadow on the table: wide and faint while it falls, tight as it lands.
    const shadow = lay(document.createElement("i"), {
      position: "absolute",
      left: "10px",
      top: "14px",
      width: `${box.width - 20}px`,
      height: `${box.height}px`,
      borderRadius: `${radius}px`,
      background: cosmic ? "rgb(0 0 0 / 0.55)" : "rgb(19 34 55 / 0.28)",
      filter: "blur(16px)",
      opacity: "0",
    });
    play(
      shadow,
      [
        { opacity: 0, scale: "1.12", filter: "blur(28px)" },
        { opacity: 0.8, scale: "1", filter: "blur(12px)", offset: 0.75 },
        { opacity: 0.9, scale: "0.99", filter: "blur(10px)" },
      ],
      { duration: 520, delay: DROP, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "both" },
    );
    const deck = lay(document.createElement("div"), {
      position: "absolute",
      left: "0",
      top: "0",
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    const slabs: HTMLElement[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const slab = document.createElement("i");
      const tilt = i === 0 ? 0 : ((i * 37) % 7) / 10 - 0.3;
      Object.assign(slab.style, {
        position: "absolute",
        inset: "0",
        borderRadius: `${radius}px`,
        // Each sheet a little lower than the one over it: the deck's edge.
        transform: `translate(${tilt * 1.5}px, ${i * 2.6}px) rotate(${tilt}deg)`,
        background: cosmic
          ? "linear-gradient(180deg, rgb(26 36 44), rgb(14 20 26))"
          : `linear-gradient(180deg, #ffffff, ${i ? "#e9f0f9" : "#f8fafe"})`,
        border: cosmic ? `1px solid ${ICE}${i ? "22" : "55"}` : `1px solid rgb(0 0 0 / ${i ? 0.09 : 0.07})`,
        boxShadow: i === count - 1 ? (cosmic ? "0 2px 0 rgb(0 0 0 / 0.5)" : "0 2px 0 rgb(72 107 137 / 0.12)") : "none",
      });
      deck.appendChild(slab);
      slabs.push(slab);
    }
    // The top sheet carries the card's face-down back until she draws it.
    const topSheet = slabs[slabs.length - 1];
    const back = () => {
      const face = document.createElement("span");
      Object.assign(face.style, {
        position: "absolute",
        inset: "8px",
        borderRadius: `${radius - 8}px`,
        border: `1px solid ${ink}${cosmic ? "66" : "88"}`,
        background: cosmic
          ? `repeating-linear-gradient(45deg, ${ICE}0a 0 2px, transparent 2px 9px), radial-gradient(circle at 50% 42%, ${ICE}26, transparent 60%), rgb(12 18 24)`
          : `repeating-linear-gradient(45deg, #ffffff0b 0 2px, transparent 2px 9px), radial-gradient(circle at 50% 42%, #2a5bd766, transparent 62%), #1e2e43`,
        boxShadow: `inset 0 0 0 4px ${cosmic ? "rgb(12 18 24)" : "#1e2e43"}, inset 0 0 0 5px ${ink}44`,
      });
      const seal = document.createElement("span");
      const sealSize = Math.min(86, box.height * 0.3);
      Object.assign(seal.style, {
        position: "absolute",
        left: "50%",
        top: "44%",
        width: `${sealSize}px`,
        height: `${sealSize}px`,
        translate: "-50% -50%",
        borderRadius: "50%",
        border: `1.5px solid ${ink}aa`,
        boxShadow: `0 0 0 6px ${ink}14, 0 0 24px ${ink}33`,
        background: `radial-gradient(circle at 50% 50%, ${ink} 0 9%, transparent 10%), radial-gradient(circle, transparent 0 38%, ${ink}66 39%, transparent 41%)`,
      });
      face.appendChild(seal);
      return face;
    };
    topSheet.appendChild(back());
    play(
      deck,
      [
        { opacity: 0, transform: "translateY(-46px) scale(1.05)" },
        { opacity: 1, transform: "translateY(-30px) scale(1.035)", offset: 0.2 },
        { opacity: 1, transform: "translateY(2px) scale(1)", offset: 0.82 },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 520, delay: DROP, easing: "cubic-bezier(0.55, 0, 0.75, 0.2)", fill: "both" },
    );
    later(DROP + 420, () => interfaceSounds.land(1, cosmic));

    /* Yumi, coming down over the deck. */
    /* Perched on the deck's top corner, clear of the title and the count. */
    const yumiSize = Math.min(64, Math.max(50, box.width * 0.15));
    const yumiLeft = box.right - yumiSize * 0.9;
    const yumiTop = box.top - yumiSize * 0.62;
    Object.assign(yumi.style, {
      left: `${yumiLeft}px`,
      top: `${yumiTop}px`,
      width: `${yumiSize}px`,
      height: `${yumiSize}px`,
      zIndex: "2",
    });
    play(
      yumi,
      [
        { opacity: 0, transform: "translateY(-24px) scale(0.85)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 520, delay: DROP + 120, easing: SETTLE, fill: "both" },
    );

    /* ── she draws the top card ──────────────────────────── */
    const DRAW = DROP + 700;
    const FLIGHT = 980;
    // Lifted up and a little toward her corner.
    const lift = Math.max(46, Math.min(84, box.height * 0.32));
    const toward = Math.min(36, box.width * 0.08);
    const EASE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
    /* Turned over in the air: lifted toward her, half a turn about its
       upright, set down face up with a little give. `turn` is where each
       face starts — the card's face turned away (-180), its back toward the
       reader (0) — and at 0.5 both are edge on, which is where one face
       hands over to the other. */
    const path = (turn: number): Keyframe[] => [
      { transform: `perspective(1600px) translate(0, 0) rotateX(0deg) rotateY(${turn}deg) scale(1)`, offset: 0 },
      { transform: `perspective(1600px) translate(${toward}px, ${-lift}px) rotateX(12deg) rotateY(${turn + 14}deg) scale(0.9)`, offset: 0.28 },
      { transform: `perspective(1600px) translate(${toward * 0.7}px, ${-lift * 0.8}px) rotateX(8deg) rotateY(${turn + 90}deg) scale(0.92)`, offset: 0.5 },
      { transform: `perspective(1600px) translate(0, -6px) rotateX(-2deg) rotateY(${turn + 178}deg) scale(1.016)`, offset: 0.82 },
      { transform: `perspective(1600px) translate(0, 1px) rotateX(0deg) rotateY(${turn + 180}deg) scale(0.998)`, offset: 0.92 },
      { transform: `perspective(1600px) translate(0, 0) rotateX(0deg) rotateY(${turn + 180}deg) scale(1)`, offset: 1 },
    ];
    /* One face at a time: each shows only while it is the one toward the
       reader, on the same eased clock as the turn. */
    const face = (from: number, to: number): Keyframe[] => [
      { opacity: from, offset: 0 },
      { opacity: from, offset: 0.5 },
      { opacity: to, offset: 0.5 },
      { opacity: to, offset: 1 },
    ];
    // The card itself, coming round to its face; out of focus until it lands.
    play(card, path(-180), { duration: FLIGHT, delay: DRAW, easing: EASE, fill: "backwards" });
    play(card, face(0, 1), { duration: FLIGHT, delay: DRAW, easing: EASE, fill: "backwards" });
    play(
      card,
      [
        { filter: "blur(6px)" },
        { filter: "blur(4px)", offset: 0.62 },
        { filter: "blur(0px)" },
      ],
      { duration: FLIGHT + 240, delay: DRAW, easing: "ease-out", fill: "backwards" },
    );
    // Its back, turning with it: the face it shows while turned away.
    const flier = add(document.createElement("div"), {
      position: "absolute",
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      borderRadius: `${radius}px`,
      background: cosmic ? "rgb(14 20 26)" : "#ffffff",
      border: cosmic ? `1px solid ${ICE}55` : "1px solid rgb(0 0 0 / 0.07)",
      transformOrigin: "50% 50%",
      opacity: "0",
      boxShadow: cosmic ? "0 18px 40px rgb(0 0 0 / 0.5)" : "0 18px 40px rgb(35 51 73 / 0.22)",
    });
    flier.appendChild(back());
    play(flier, path(0), { duration: FLIGHT, delay: DRAW, easing: EASE, fill: "both" });
    play(flier, face(1, 0), { duration: FLIGHT, delay: DRAW, easing: EASE, fill: "both" });
    later(DRAW, () => {
      // Drawn: the deck's top sheet is the one in the air now.
      topSheet.style.visibility = "hidden";
      interfaceSounds.leaf(0.8);
    });
    later(DRAW + FLIGHT * 0.84, () => interfaceSounds.land(1, cosmic));
    // A card's shadow travels under it, lifting with it.
    play(
      shadow,
      [
        { opacity: 0.9, scale: "0.99", translate: "0 0", filter: "blur(10px)" },
        { opacity: 0.45, scale: "0.9", translate: "0 26px", filter: "blur(22px)", offset: 0.3 },
        { opacity: 0.6, scale: "0.94", translate: "0 14px", filter: "blur(16px)", offset: 0.6 },
        { opacity: 0.85, scale: "1", translate: "0 0", filter: "blur(12px)", offset: 0.9 },
        { opacity: 0, scale: "1", translate: "0 0", filter: "blur(12px)" },
      ],
      { duration: FLIGHT + 500, delay: DRAW, easing: "ease-in-out", fill: "forwards" },
    );
    // The rest of the deck goes under it as it lands.
    play(
      deck,
      [
        { opacity: 1, transform: "translateY(0) scale(1)" },
        { opacity: 1, transform: "translateY(0) scale(1)", offset: 0.55 },
        { opacity: 0, transform: "translateY(10px) scale(0.97)" },
      ],
      { duration: FLIGHT + 200, delay: DRAW, easing: "ease-in", fill: "forwards" },
    );
    // She has dealt it, and goes.
    play(
      yumi,
      [
        { opacity: 1, transform: "translateY(0) scale(1)" },
        { opacity: 1, transform: "translateY(4px) scale(1.04)", offset: 0.2 },
        { opacity: 0, transform: "translateY(-18px) scale(0.9)" },
      ],
      { duration: 700, delay: DRAW + 260, easing: "ease-in-out", fill: "forwards" },
    );

    /* The word on it decodes as it comes into focus. */
    const word = card.querySelector("[data-review-word]");
    if (word && !word.querySelector("ruby")) {
      const nodes = textNodes(word).map(borrowText);
      for (const node of nodes) node.write(scramble(node.original, 0));
      let done = false;
      restores.push(() => {
        if (!done) for (const node of nodes) node.giveBack();
      });
      const begin = performance.now() + DRAW + FLIGHT * 0.6;
      let last = 0;
      const tick = (now: number) => {
        const p = (now - begin) / 620;
        if (p >= 1 || now - last > 45) {
          last = now;
          // React has put in another card's word: it is React's now.
          for (const node of nodes) if (!node.write(scramble(node.original, Math.max(0, p)))) done = true;
        }
        if (p >= 1) done = true;
        if (!done && !ended) frames.add(requestAnimationFrame(tick));
      };
      frames.add(requestAnimationFrame(tick));
    }

    /* ── 進度軌道點火 ───────────────────────────────────── */
    const counter = document.querySelector<HTMLElement>("[data-review-count]");
    const counterBox = counter?.getBoundingClientRect();
    const ORBIT = lead + 200;
    if (counter && counterBox && counterBox.width > 0) {
      const rx = counterBox.width / 2 + 14;
      const ry = counterBox.height / 2 + 9;
      const ocx = counterBox.left + counterBox.width / 2;
      const ocy = counterBox.top + counterBox.height / 2;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("width", `${rx * 2 + 20}`);
      svg.setAttribute("height", `${ry * 2 + 20}`);
      svg.setAttribute("viewBox", `${-rx - 10} ${-ry - 10} ${rx * 2 + 20} ${ry * 2 + 20}`);
      Object.assign(svg.style, { position: "absolute", left: `${ocx - rx - 10}px`, top: `${ocy - ry - 10}px`, overflow: "visible" });
      const d = `M 0 ${-ry} A ${rx} ${ry} 0 1 1 -0.01 ${-ry}`;
      svg.innerHTML = `<g transform="rotate(-12)"><path d="${d}" fill="none" stroke="${ink}" stroke-opacity="0.85" stroke-width="1.4" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></g>`;
      layer.appendChild(svg);
      const line = svg.querySelector("path")!;
      play(line, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
        duration: 900,
        delay: ORBIT,
        easing: "cubic-bezier(0.45, 0, 0.2, 1)",
        fill: "both",
      });
      play(svg, [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 2200, delay: ORBIT, fill: "forwards" });
      // The star at the head of the line, along the same tilted ellipse.
      const star = document.createElement("i");
      Object.assign(star.style, {
        position: "absolute",
        left: "0",
        top: "0",
        width: "7px",
        height: "7px",
        margin: "-3.5px",
        borderRadius: "50%",
        background: "#fff",
        boxShadow: `0 0 0 1.5px ${GOLD}, 0 0 10px 3px ${GOLD}aa`,
        opacity: "0",
      });
      layer.appendChild(star);
      const tiltRad = (-12 * Math.PI) / 180;
      const STEPS = 36;
      const along: Keyframe[] = [];
      for (let k = 0; k <= STEPS; k++) {
        // From the top, clockwise, as the line is drawn.
        const a = -Math.PI / 2 + (k / STEPS) * Math.PI * 2;
        const ex = Math.cos(a) * rx;
        const ey = Math.sin(a) * ry;
        const x = ocx + ex * Math.cos(tiltRad) - ey * Math.sin(tiltRad);
        const y = ocy + ex * Math.sin(tiltRad) + ey * Math.cos(tiltRad);
        along.push({ translate: `${x}px ${y}px`, opacity: k === 0 ? 0 : k === STEPS ? 0 : 1, offset: k / STEPS });
      }
      play(star, along, { duration: 900, delay: ORBIT, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "both" });
      // N counts up from 0.
      const totalNode = textNodes(counter).reverse().find((node) => /\d/.test(node.nodeValue ?? ""));
      if (totalNode) {
        const text = totalNode.nodeValue ?? "";
        const target = Number(text.replace(/[^\d]/g, ""));
        if (Number.isFinite(target) && target > 1) {
          const borrowed = borrowText(totalNode);
          borrowed.write(text.replace(/\d+/, "0"));
          let done = false;
          restores.push(() => {
            if (!done) borrowed.giveBack();
          });
          const begin = performance.now() + ORBIT;
          const length = Math.min(900, 400 + target * 12);
          const tick = (now: number) => {
            const p = Math.min(1, Math.max(0, (now - begin) / length));
            const eased = 1 - (1 - p) ** 3;
            if (!borrowed.write(p >= 1 ? text : text.replace(/\d+/, String(Math.round(target * eased))))) done = true;
            if (p >= 1) done = true;
            if (!done && !ended) frames.add(requestAnimationFrame(tick));
          };
          frames.add(requestAnimationFrame(tick));
        }
      }
    }
    // A light running along the progress bar.
    const bar = document.querySelector<HTMLElement>("[data-review-bar]");
    const barBox = bar?.getBoundingClientRect();
    if (barBox && barBox.width > 0) {
      const glint = add(document.createElement("i"), {
        position: "absolute",
        left: `${barBox.left}px`,
        top: `${barBox.top + barBox.height / 2 - 6}px`,
        width: "64px",
        height: "12px",
        marginLeft: "-32px",
        borderRadius: "6px",
        background: `radial-gradient(50% 50% at 50% 50%, #ffffff, ${ink}aa 40%, ${ink}00 75%)`,
        mixBlendMode: cosmic ? "plus-lighter" : "normal",
        opacity: "0",
      });
      play(
        glint,
        [
          { translate: "0 0", opacity: 0 },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.85 },
          { translate: `${barBox.width}px 0`, opacity: 0 },
        ],
        { duration: 900, delay: ORBIT + 260, easing: "cubic-bezier(0.45, 0, 0.3, 1)", fill: "both" },
      );
    }

    const end = () => {
      if (ended) return;
      ended = true;
      window.removeEventListener("pointerdown", end, true);
      window.removeEventListener("keydown", end, true);
      window.removeEventListener("click", end, true);
      timers.forEach((timer) => window.clearTimeout(timer));
      frames.forEach((frame) => cancelAnimationFrame(frame));
      for (const a of animations) a.cancel();
      for (const restore of restores) restore();
      layer.style.display = "none";
    };
    window.addEventListener("pointerdown", end, true);
    window.addEventListener("keydown", end, true);
    // A click without a pointer before it (assistive tech, a script): the same.
    window.addEventListener("click", end, true);
    later(DRAW + FLIGHT + 1300, end);
    return end;
  }, [cardRef, cosmic, total, mounted]);

  if (!mounted) return null;
  return createPortal(
    <div
      ref={layerRef}
      data-review-opening=""
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, zIndex: 60, pointerEvents: "none", overflow: "hidden" }}
    >
      <div ref={yumiRef} style={{ position: "absolute", opacity: 0, filter: "drop-shadow(0 8px 14px rgb(0 0 0 / 0.18))" }}>
        <ExchangeNotesMark className="h-full w-full" />
      </div>
    </div>,
    document.body,
  );
}
