import { requestCapsuleThrow } from "@/lib/home/capsuleThrow";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   Crossing between the two homes (Chi, 2026-12-02: 一般模式到 cosmic 模式
   的動畫應該要更酷; 日落入夜, Yumi 變身, 全像建構 — and the way back too;
   2026-12-03: 卡卡的很粗糙 → made smooth)

   Into Cosmic, over the Standard home while the veil comes up:
     日落入夜 — the light warms to gold, then violet, then night; the sun goes
       down beside Yumi behind her horizon, its path of light on the floor;
       the capsules lift off and rise as stars, and fine lines join them;
       the rest of the stars come out, a shooting star crosses.
     Yumi 變身 — the lights round her go out one by one, a ring of light
       passes down her, her eye lights ice blue; the night closes on her
       last, until that eye is all there is.
   Then, as the veil lifts off the Cosmic home:
     全像建構 — her eye's light goes to where her eye now is and she comes
       out of it; a scan line opens up and down the screen; each part of the
       deck is drawn as a blueprint where it passes and set in as glass.

   Back to Standard, the same in reverse: dawn, the sun rising with its
   rays, the morning star last to go, the stars falling to the capsules'
   places, her eye cooling to gold; then the home drawn in pencil under a
   warm line and set in as paper, the capsules thrown from her.

   SMOOTH, ON A PHONE (2026-12-03). Everything that moves is a transform or
   an opacity on its own layer, which the compositor runs by itself however
   busy the page is — and the page is busiest exactly here, mounting the
   other home under the veil (a second or more on a slowed phone). Nothing
   animates a mask, a filter, a clip-path or an SVG stroke, all of which
   repaint on the main thread each frame: a colour change is two layers
   cross-fading, a line drawing itself is a line scaling from its end, a
   pool of light closing is a disc of night fading in over it. The layers
   are few and built in one pass, the page measured once.

   A touch ends the build at once. Reduced motion: the context never starts
   a crossing, so none of this runs.
   ========================================================= */

const ICE = "#b8e8e5";
const GOLD = "#e8b04a";
const NIGHT = "#08090b";
const PAPER = "#f4f1ea";

type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number; right: number; bottom: number };

/** Where Yumi's eye was when the cover ended: the build starts from there. */
let eyeAtCover: Point | null = null;

/** A box, if the element is on screen (one read each: no style queries). */
function boxOf(el: Element | null | undefined): Box | null {
  if (!el) return null;
  const b = el.getBoundingClientRect();
  if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > window.innerHeight) return null;
  return { left: b.left, top: b.top, width: b.width, height: b.height, right: b.right, bottom: b.bottom };
}

/** A layer: absolutely placed, its own compositing layer from the start. */
function layer(parent: HTMLElement, style: Partial<CSSStyleDeclaration>, tag = "i") {
  const el = document.createElement(tag);
  Object.assign(el.style, { position: "absolute", pointerEvents: "none", willChange: "transform, opacity" }, style);
  parent.appendChild(el);
  return el;
}

/** Seeded, so a crossing's sky is the same each time. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Many small stars as one layer: one element, a gradient per star. */
function starField(parent: HTMLElement, random: () => number, count: number, area: { w: number; h: number }, ink: string) {
  const dots: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = 0.6 + random() * 1.1;
    const a = (0.45 + random() * 0.55).toFixed(2);
    dots.push(`radial-gradient(${r}px ${r}px at ${(random() * area.w).toFixed(1)}px ${(random() * area.h).toFixed(1)}px, rgb(255 255 255 / ${a}), transparent)`);
  }
  return layer(parent, { left: "0", top: "0", width: `${area.w}px`, height: `${area.h}px`, background: dots.join(","), opacity: "0", color: ink });
}

/** A line from a to b that draws itself from a: a scaleX from its start. */
function line(parent: HTMLElement, a: Point, b: Point, colour: string, thickness = 1) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return layer(parent, {
    left: `${a.x}px`,
    top: `${a.y - thickness / 2}px`,
    width: `${length}px`,
    height: `${thickness}px`,
    background: colour,
    transformOrigin: "0 50%",
    transform: `rotate(${angle}deg) scaleX(0)`,
  });
}

function yumiBox(target: "standard" | "yumi-cosmic"): Box | null {
  return target === "standard"
    ? boxOf(document.querySelector("[data-yumi-figure]"))
    : boxOf(document.querySelector("[data-cosmic-yumi-live]")) ?? boxOf(document.querySelector('[data-arrive="yumi"]'));
}

function eyeOf(box: Box, target: "standard" | "yumi-cosmic"): Point {
  return target === "standard"
    ? { x: box.left + box.width * 0.62, y: box.top + box.height * 0.46 }
    : { x: box.left + box.width * 0.58, y: box.top + box.height * 0.42 };
}

type Runner = {
  play: (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => void;
  later: (ms: number, run: () => void) => void;
  /** Build the rest a frame from now, on the same clock (so nothing is late). */
  soon: (build: () => void) => void;
  stop: () => void;
};

/*
 * All timings are from the moment the scene began. What is built a frame
 * later (`soon`) has its delays shortened by however long that frame took,
 * so it lands exactly where it would have: the first frame only builds what
 * is seen at once, and the press answers without a stall.
 */
function runner(): Runner {
  const animations: Animation[] = [];
  const timers: number[] = [];
  const t0 = performance.now();
  let shift = 0;
  let stopped = false;
  let pending = 0;
  return {
    play(el, frames, options) {
      const delay = Number(options.delay ?? 0) - shift;
      const a = el.animate?.(frames, { ...options, delay });
      if (a) animations.push(a);
    },
    later(ms, run) {
      timers.push(window.setTimeout(run, Math.max(0, ms - shift)));
    },
    soon(build) {
      pending = requestAnimationFrame(() => {
        timers.push(window.setTimeout(() => {
          if (stopped) return;
          const before = shift;
          shift = performance.now() - t0;
          build();
          shift = before;
        }, 0));
      });
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(pending);
      timers.forEach((timer) => window.clearTimeout(timer));
      animations.forEach((a) => a.cancel());
    },
  };
}

/** Fade in over [from, to] of the scene, and stay. */
const fadeIn = (r: Runner, el: Element, at: (f: number) => number, from: number, to: number, peak = 1, easing = "ease-in-out") =>
  r.play(el, [{ opacity: 0 }, { opacity: peak }], { duration: Math.max(1, at(to - from)), delay: at(from), easing, fill: "both" });

/* ================================================================
   Into Cosmic: dusk, and Yumi's change. Inside the veil, `ms` long;
   the veil must be wholly night by the end.
   ================================================================ */
export function playDusk(stage: HTMLElement, ms: number): () => void {
  const r = runner();
  const at = (f: number) => Math.round(ms * f);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const random = seeded(7);

  /* The page, measured once. */
  const yumi = yumiBox("standard");
  const eye = yumi ? eyeOf(yumi, "standard") : { x: W / 2, y: H * 0.42 };
  const floor = boxOf(document.querySelector("[data-yumi-floor]"));
  const horizon = floor ? floor.top + floor.height / 2 : yumi ? yumi.bottom : H * 0.55;
  const capsules = Array.from(document.querySelectorAll("[data-floating-cookie]:not([data-out])"))
    .map((el) => boxOf(el))
    .filter((b): b is Box => !!b)
    .slice(0, 9);
  const lights = [
    ...Array.from(document.querySelectorAll("[data-home-hangyumi-key], [data-home-shop-key], [data-home-word-yumi-key]")),
    document.querySelector("[data-home-when]")?.closest("[data-yumi-protected]") ?? null,
    document.querySelector('[data-coach-target="search-field"]'),
    ...Array.from(document.querySelectorAll("[data-home-notice]")),
  ].filter((el): el is Element => !!el && !!boxOf(el));
  const h = (horizon / H) * 100;
  const pool = Math.max(110, (yumi?.width ?? 140) * 0.8);

  /* The light: golden hour, then dusk, each one opacity over the page. */
  fadeIn(r, layer(stage, {
    inset: "0",
    background: `linear-gradient(180deg, #f7d79a14 0%, #f6c37a40 ${h - 22}%, #f0985470 ${h}%, #c46a4a2e 100%)`,
    opacity: "0",
  }), at, 0, 0.34);
  fadeIn(r, layer(stage, {
    inset: "0",
    background: `linear-gradient(180deg, #1e1a3ad0 0%, #4a3264c0 ${h - 18}%, #a85874b0 ${h}%, #2a1d36d0 100%)`,
    opacity: "0",
  }), at, 0.24, 0.62);
  // Her own pool of light in the dusk, warm, closing in on her as night comes.
  const glowPool = layer(stage, {
    left: `${eye.x - pool}px`,
    top: `${eye.y - pool}px`,
    width: `${pool * 2}px`,
    height: `${pool * 2}px`,
    borderRadius: "50%",
    background: "radial-gradient(circle, #fff3dc8c 0%, #ffe9c440 34%, #ffe0b000 68%)",
    opacity: "0",
  });
  r.play(glowPool, [
    { opacity: 0, transform: "scale(1.15)" },
    { opacity: 1, transform: "scale(1)", offset: 0.45 },
    { opacity: 0.85, transform: "scale(0.72)", offset: 0.8 },
    { opacity: 0, transform: "scale(0.35)" },
  ], { duration: at(0.8), delay: at(0.18), easing: "ease-in-out", fill: "both" });

  /* The sun, going down beside her, reddening (a second disc fading in). */
  const sky = layer(stage, { left: "0", top: "0", width: "100%", height: `${horizon}px`, overflow: "hidden", willChange: "auto" });
  if (yumi) {
    const cut = `radial-gradient(ellipse ${yumi.width * 0.5}px ${yumi.height * 0.5}px at ${yumi.left + yumi.width / 2}px ${yumi.top + yumi.height / 2}px, transparent 82%, #000 100%)`;
    sky.style.maskImage = cut;
    sky.style.setProperty("-webkit-mask-image", cut);
  }
  const sunSize = Math.min(120, W * 0.26);
  const sunX = Math.min(W - sunSize * 0.42, (yumi?.right ?? eye.x + 70) + sunSize * 0.38);
  const sun = layer(sky, {
    left: `${sunX - sunSize / 2}px`,
    top: `${horizon - sunSize * 2.2}px`,
    width: `${sunSize}px`,
    height: `${sunSize}px`,
    borderRadius: "50%",
    background: "radial-gradient(circle at 50% 45%, #fff7dc 0%, #ffd98a 38%, #ff9f52 70%, #ff7a3a 100%)",
    boxShadow: "0 0 40px 14px #ffb36a88, 0 0 120px 40px #ff8a4a44",
  });
  const ember = layer(sun, {
    inset: "0",
    borderRadius: "50%",
    background: "radial-gradient(circle at 50% 45%, #ffd2a0 0%, #ff8a4a 45%, #e0502a 85%, #b8401f 100%)",
    opacity: "0",
  });
  r.play(sun, [
    { transform: "translateY(0)" },
    { transform: `translateY(${sunSize * 1.4}px)`, offset: 0.6 },
    { transform: `translateY(${sunSize * 2.5}px)` },
  ], { duration: at(0.64), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" });
  fadeIn(r, ember, at, 0.1, 0.56);
  // Its path of light on the floor, rippling.
  const path = layer(stage, {
    left: `${sunX - sunSize * 0.3}px`,
    top: `${horizon + 2}px`,
    width: `${sunSize * 0.6}px`,
    height: `${Math.min(120, H - horizon)}px`,
    background: "repeating-linear-gradient(180deg, #ffc98ac0 0 3px, #ffc98a00 3px 9px)",
    maskImage: "linear-gradient(180deg, #000, transparent)",
    transformOrigin: "50% 0",
    opacity: "0",
  });
  path.style.setProperty("-webkit-mask-image", "linear-gradient(180deg, #000, transparent)");
  r.play(path, [
    { opacity: 0, transform: "scale(1, 0.6)" },
    { opacity: 0.75, transform: "scale(1, 1)", offset: 0.3 },
    { opacity: 0.55, transform: "scale(0.8, 1.05)", offset: 0.6 },
    { opacity: 0, transform: "scale(0.4, 0.9)" },
  ], { duration: at(0.6), delay: at(0.05), easing: "ease-in-out", fill: "both" });

  /* What comes later is built a frame later (Runner.soon). */
  r.soon(() => {
    /* The night's stars coming out, two fields breathing out of step. */
    const area = { w: W, h: horizon * 0.95 };
    const fieldA = starField(stage, random, 26, area, ICE);
    const fieldB = starField(stage, random, 22, area, ICE);
    fadeIn(r, fieldA, at, 0.42, 0.7);
    r.play(fieldB, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0.45, offset: 0.7 }, { opacity: 1 }], {
      duration: at(0.55), delay: at(0.5), easing: "ease-in-out", fill: "both",
    });

    /* The capsules lift off and rise as stars, each with a streak below it. */
    const canvas = document.querySelector<HTMLElement>("[data-capsule-canvas]");
    canvas?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: at(0.18), delay: at(0.08), fill: "forwards" });
    const lifted: Point[] = [];
    capsules.forEach((box, i) => {
      const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const to = { x: from.x + (random() - 0.5) * 40, y: Math.max(40, Math.min(from.y, horizon) - 120 - random() * 200) };
      lifted.push(to);
      const delay = at(0.1 + i * 0.025);
      const flight = at(0.42);
      const star = layer(stage, {
        left: `${-7}px`,
        top: `${-7}px`,
        width: "14px",
        height: "14px",
        borderRadius: "50%",
        background: "radial-gradient(circle, #ffffff 0 18%, #fff3d0 30%, #ffe2a066 55%, transparent 72%)",
      });
      r.play(star, [
        { transform: `translate(${from.x}px, ${from.y}px) scale(2.2)`, opacity: 0 },
        { transform: `translate(${from.x}px, ${from.y}px) scale(2)`, opacity: 1, offset: 0.12 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(0.7)`, opacity: 1 },
      ], { duration: flight, delay, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
      // A short tail behind it, pointing back the way it came, riding with it.
      const angle = (Math.atan2(from.y - to.y, from.x - to.x) * 180) / Math.PI;
      const tail = layer(star, {
        left: "7px",
        top: "6px",
        width: "46px",
        height: "2px",
        borderRadius: "2px",
        background: "linear-gradient(90deg, #fff6dcd9, #ffe2a000)",
        transformOrigin: "0 50%",
        transform: `rotate(${angle}deg)`,
        willChange: "opacity",
      });
      r.play(tail, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.8, offset: 0.7 }, { opacity: 0 }], {
        duration: flight, delay, easing: "ease-in-out", fill: "both",
      });
    });
    // Joined, each to its nearest not yet joined, as a constellation.
    if (lifted.length > 1) {
      const order = [lifted[0]];
      const left = lifted.slice(1);
      while (left.length) {
        const last = order[order.length - 1];
        left.sort((p, q) => Math.hypot(p.x - last.x, p.y - last.y) - Math.hypot(q.x - last.x, q.y - last.y));
        order.push(left.shift()!);
      }
      const each = at(0.3) / (order.length - 1);
      for (let i = 0; i < order.length - 1; i++) {
        const seg = line(stage, order[i], order[i + 1], `${ICE}88`);
        const angle = (Math.atan2(order[i + 1].y - order[i].y, order[i + 1].x - order[i].x) * 180) / Math.PI;
        r.play(seg, [{ transform: `rotate(${angle}deg) scaleX(0)` }, { transform: `rotate(${angle}deg) scaleX(1)` }], {
          duration: Math.max(60, each), delay: at(0.56) + i * each, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both",
        });
      }
    }
    // A few brighter stars with a halo, and a shooting star.
    for (let i = 0; i < 6; i++) {
      const halo = layer(stage, {
        left: `${random() * W - 9}px`,
        top: `${20 + random() * horizon * 0.7 - 9}px`,
        width: "18px",
        height: "18px",
        borderRadius: "50%",
        background: `radial-gradient(circle, #ffffff 0 10%, ${ICE}88 22%, ${ICE}00 70%)`,
        opacity: "0",
      });
      r.play(halo, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)" }, { opacity: 0.55, transform: "scale(0.85)" }, { opacity: 1, transform: "scale(1)" }], {
        duration: 1400, delay: at(0.5 + random() * 0.3), easing: "ease-in-out", fill: "both",
      });
    }
    const meteorLength = Math.min(170, W * 0.42);
    const meteor = layer(stage, {
      left: "0",
      top: "0",
      width: `${meteorLength}px`,
      height: "2px",
      borderRadius: "2px",
      background: `linear-gradient(90deg, ${ICE}00, ${ICE}66 60%, #ffffff)`,
      transformOrigin: "100% 50%",
      opacity: "0",
    });
    const mx = W * 0.18 - meteorLength;
    const my = Math.max(30, horizon * 0.12);
    r.play(meteor, [
      { transform: `translate(${mx}px, ${my}px) rotate(24deg) scaleX(0.3)`, opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { transform: `translate(${mx + W * 0.45}px, ${my + W * 0.2}px) rotate(24deg) scaleX(0.6)`, opacity: 0 },
    ], { duration: 640, delay: at(0.64), easing: "cubic-bezier(0.3, 0, 0.6, 1)", fill: "both" });
  });

  /* The lights round her go out, one by one: opacity only. */
  const restores: (() => void)[] = [];
  lights.forEach((el, i) => {
    const when = at(0.2) + i * Math.min(90, at(0.4) / Math.max(1, lights.length));
    const a = el.animate?.([{ opacity: 1 }, { opacity: 0.12 }], { duration: 260, delay: when, easing: "ease-in", fill: "forwards" });
    if (a) restores.push(() => a.cancel());
    r.later(when, () => interfaceSounds.tap());
  });

  r.soon(() => {
    /* The night, with a hole round her (still, never animated), then a disc
       of night fading in over the hole: the last light, hers, goes out. */
    const night = layer(stage, {
      inset: "0",
      background: `radial-gradient(ellipse 75% 38% at 90% 0%, rgb(125 77 116 / 0.11), transparent 75%), radial-gradient(ellipse 65% 35% at 0% 90%, rgb(105 143 134 / 0.055), transparent 75%), ${NIGHT}`,
      opacity: "0",
    });
    const hole = `radial-gradient(circle at ${eye.x}px ${eye.y}px, transparent ${pool * 0.45}px, #000 ${pool * 0.9}px)`;
    night.style.maskImage = hole;
    night.style.setProperty("-webkit-mask-image", hole);
    fadeIn(r, night, at, 0.4, 0.74, 1, "cubic-bezier(0.5, 0, 0.3, 1)");
    const plug = layer(stage, {
      left: `${eye.x - pool}px`,
      top: `${eye.y - pool}px`,
      width: `${pool * 2}px`,
      height: `${pool * 2}px`,
      borderRadius: "50%",
      background: `radial-gradient(circle, ${NIGHT} 0 55%, ${NIGHT}00 72%)`,
      opacity: "0",
    });
    r.play(plug, [{ opacity: 0, transform: "scale(1.3)" }, { opacity: 1, transform: "scale(1)" }], {
      duration: at(0.24), delay: at(0.72), easing: "cubic-bezier(0.6, 0, 0.4, 1)", fill: "both",
    });

    /* Yumi's change: a ring down her, then her eye, ice, above the night. */
    if (yumi) {
      const ring = layer(stage, {
        left: `${yumi.left - yumi.width * 0.08}px`,
        top: `${yumi.top - 13}px`,
        width: `${yumi.width * 1.16}px`,
        height: "26px",
        borderRadius: "50%",
        border: `1.5px solid ${ICE}`,
        boxShadow: `0 0 16px 2px ${ICE}aa, inset 0 0 12px ${ICE}66`,
        opacity: "0",
      });
      r.play(ring, [
        { transform: "translateY(0)", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        { transform: `translateY(${yumi.height}px)`, opacity: 0 },
      ], { duration: at(0.3), delay: at(0.44), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" });
    }
    const glow = layer(stage, {
      left: `${eye.x - 60}px`,
      top: `${eye.y - 60}px`,
      width: "120px",
      height: "120px",
      borderRadius: "50%",
      background: `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}66 22%, ${ICE}00 62%)`,
      opacity: "0",
    });
    r.play(glow, [
      { opacity: 0, transform: "scale(0.2)" },
      { opacity: 1, transform: "scale(1.25)", offset: 0.4 },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: at(0.3), delay: at(0.7), easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "both" });
  });
  r.later(at(0.72), () => interfaceSounds.formed(true));
  eyeAtCover = eye;

  return () => {
    r.stop();
    restores.forEach((restore) => restore());
  };
}

/* ================================================================
   Back to Standard: dawn. Inside the veil, `ms` long; the veil must be
   wholly paper by the end.
   ================================================================ */
export function playDawn(stage: HTMLElement, ms: number): () => void {
  const r = runner();
  const at = (f: number) => Math.round(ms * f);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const random = seeded(11);
  const yumi = yumiBox("yumi-cosmic");
  const eye = yumi ? eyeOf(yumi, "yumi-cosmic") : { x: W / 2, y: H * 0.4 };
  const horizonBox = document.querySelector("[data-deck-horizon]")?.getBoundingClientRect();
  const horizon = horizonBox && horizonBox.width > 0 ? horizonBox.top : yumi ? yumi.bottom : H * 0.55;
  const h = (horizon / H) * 100;

  /* Indigo, then rose and gold at the horizon, then full gold, then paper. */
  fadeIn(r, layer(stage, { inset: "0", background: `linear-gradient(180deg, #14132ae6 0%, #2e2752e0 ${h - 22}%, #6a3f6ed9 ${h}%, #1c1730ee 100%)`, opacity: "0" }), at, 0, 0.26);
  fadeIn(r, layer(stage, { inset: "0", background: `linear-gradient(180deg, #3a3466e0 0%, #9a5d86d9 ${h - 20}%, #f08e7ce0 ${h - 4}%, #ffc48ae6 ${h}%, #5a3a4ee0 100%)`, opacity: "0" }), at, 0.18, 0.46);
  fadeIn(r, layer(stage, { inset: "0", background: `linear-gradient(180deg, #f6d7b8f0 0%, #fbd3a0f2 ${h - 14}%, #ffd08af5 ${h}%, #f4e2c8f5 100%)`, opacity: "0" }), at, 0.4, 0.72);
  fadeIn(r, layer(stage, { inset: "0", background: `radial-gradient(120% 70% at 12% -8%, rgb(255 255 255 / 0.75) 0%, rgb(255 255 255 / 0) 62%), ${PAPER}`, opacity: "0" }), at, 0.7, 1);

  // The morning star, last of the night to go.
  const venus = layer(stage, {
    left: `${W * 0.2 - 11}px`, top: `${Math.max(40, horizon * 0.2) - 11}px`, width: "22px", height: "22px", borderRadius: "50%",
    background: "radial-gradient(circle, #ffffff 0 12%, #fff2d6aa 26%, #fff2d600 70%)",
  });
  r.play(venus, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0.85, transform: "scale(1.15)", offset: 0.5 }, { opacity: 0, transform: "scale(0.8)" }], {
    duration: at(0.78), easing: "ease-in", fill: "both",
  });

  /* The sun, rising on the other side of her, paling as it climbs. */
  const sky = layer(stage, { left: "0", top: "0", width: "100%", height: `${horizon}px`, overflow: "hidden", willChange: "auto" });
  if (yumi) {
    const cut = `radial-gradient(ellipse ${yumi.width * 0.5}px ${yumi.height * 0.5}px at ${yumi.left + yumi.width / 2}px ${yumi.top + yumi.height / 2}px, transparent 82%, #000 100%)`;
    sky.style.maskImage = cut;
    sky.style.setProperty("-webkit-mask-image", cut);
  }
  const sunSize = Math.min(120, W * 0.26);
  const sunX = Math.max(sunSize * 0.42, (yumi?.left ?? eye.x - 70) - sunSize * 0.38);
  const sun = layer(sky, {
    left: `${sunX - sunSize / 2}px`, top: `${horizon + sunSize * 0.3}px`, width: `${sunSize}px`, height: `${sunSize}px`, borderRadius: "50%",
    background: "radial-gradient(circle at 50% 45%, #ffd2a0 0%, #ff8a4a 45%, #e0502a 85%, #b8401f 100%)",
    boxShadow: "0 0 40px 14px #ffc47a88, 0 0 140px 50px #ffd59a55",
  });
  const day = layer(sun, { inset: "0", borderRadius: "50%", background: "radial-gradient(circle at 50% 45%, #fffaf0 0%, #ffe7a8 40%, #ffbf6a 75%, #ff9c52 100%)", opacity: "0" });
  r.play(sun, [
    { transform: "translateY(0)" },
    { transform: `translateY(${-sunSize * 1.4}px)`, offset: 0.55 },
    { transform: `translateY(${-sunSize * 2.6}px)` },
  ], { duration: at(0.75), delay: at(0.12), easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "both" });
  fadeIn(r, day, at, 0.3, 0.8);
  // Its rays, turning slowly.
  const rays = layer(stage, {
    left: `${sunX - sunSize * 2}px`, top: `${horizon - sunSize * 3.8}px`, width: `${sunSize * 4}px`, height: `${sunSize * 4}px`, borderRadius: "50%",
    background: "repeating-conic-gradient(from 0deg, #fff3d055 0deg 4deg, #fff3d000 4deg 15deg)",
    maskImage: "radial-gradient(circle, #000 18%, transparent 68%)",
    opacity: "0",
  });
  rays.style.setProperty("-webkit-mask-image", "radial-gradient(circle, #000 18%, transparent 68%)");
  r.play(rays, [{ opacity: 0, transform: "rotate(0deg)" }, { opacity: 0.9, transform: "rotate(10deg)", offset: 0.5 }, { opacity: 0.5, transform: "rotate(20deg)" }], {
    duration: at(0.55), delay: at(0.45), easing: "ease-out", fill: "both",
  });

  r.soon(() => {
    /* The stars come down to where the capsules will float, warming as they fall. */
    const PLACES = [[.19,.315],[.82,.32],[.16,.53],[.82,.55],[.68,.23],[.14,.83],[.87,.85],[.45,.29],[.9,.66]];
    PLACES.forEach(([px, py], i) => {
      const to = { x: px * W, y: py * H };
      const from = { x: to.x + (random() - 0.5) * 60, y: Math.max(30, to.y - 160 - random() * 160) };
      const star = layer(stage, {
        left: "-8px", top: "-8px", width: "16px", height: "16px", borderRadius: "50%",
        background: "radial-gradient(circle, #ffffff 0 16%, #e0f6f4 28%, #b8e8e555 55%, transparent 72%)",
      });
      const warm = layer(star, { inset: "0", borderRadius: "50%", background: "radial-gradient(circle, #fffaf0 0 16%, #ffe2a0 30%, #ffd08a66 55%, transparent 72%)", opacity: "0", willChange: "opacity" });
      const options = { duration: at(0.62), delay: at(0.06 + i * 0.022), easing: "cubic-bezier(0.5, 0, 0.3, 1)", fill: "both" as const };
      r.play(star, [
        { transform: `translate(${from.x}px, ${from.y}px) scale(0.6)`, opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(1.8)`, opacity: 1, offset: 0.85 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(1.4)`, opacity: 0 },
      ], options);
      r.play(warm, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], options);
    });

    // Motes of light in the morning air.
    for (let i = 0; i < 14; i++) {
      const size = 2 + random() * 3;
      const mote = layer(stage, {
        left: `${random() * W}px`, top: `${horizon * 0.3 + random() * (H - horizon * 0.3)}px`, width: `${size}px`, height: `${size}px`, borderRadius: "50%",
        background: "radial-gradient(circle, #fffaf0, #ffdca066 60%, transparent)", opacity: "0",
      });
      r.play(mote, [{ opacity: 0, transform: "translate(0, 0)" }, { opacity: 0.9, offset: 0.3 }, { opacity: 0, transform: `translate(${(random() - 0.5) * 30}px, ${-30 - random() * 50}px)` }], {
        duration: at(0.5), delay: at(0.38 + random() * 0.3), easing: "ease-out", fill: "both",
      });
    }

    /* Her ice eye cools to gold (two glows cross-fading); a ring passes up her. */
    if (yumi) {
      const ring = layer(stage, {
        left: `${yumi.left - yumi.width * 0.08}px`, top: `${yumi.bottom - 13}px`, width: `${yumi.width * 1.16}px`, height: "26px", borderRadius: "50%",
        border: `1.5px solid ${GOLD}`, boxShadow: `0 0 16px 2px ${GOLD}aa, inset 0 0 12px ${GOLD}66`, opacity: "0",
      });
      r.play(ring, [
        { transform: "translateY(0)", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        { transform: `translateY(${-yumi.height}px)`, opacity: 0 },
      ], { duration: at(0.32), delay: at(0.2), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" });
    }
    const iceEye = layer(stage, {
      left: `${eye.x - 55}px`, top: `${eye.y - 55}px`, width: "110px", height: "110px", borderRadius: "50%",
      background: `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}55 24%, ${ICE}00 62%)`,
    });
    const goldEye = layer(stage, {
      left: `${eye.x - 55}px`, top: `${eye.y - 55}px`, width: "110px", height: "110px", borderRadius: "50%",
      background: "radial-gradient(circle, #ffffff 0 5%, #ffe2a0 10%, #ffd27a55 24%, #ffd27a00 62%)", opacity: "0",
    });
    r.play(iceEye, [{ opacity: 1 }, { opacity: 0 }], { duration: at(0.4), delay: at(0.15), easing: "ease-in-out", fill: "both" });
    r.play(goldEye, [{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: at(0.7), delay: at(0.1), easing: "ease-in-out", fill: "both" });
  });
  r.later(at(0.4), () => interfaceSounds.reward());
  eyeAtCover = eye;

  return () => r.stop();
}

/* ================================================================
   As the veil lifts: the home being entered is built where a line of
   light passes. Over the page, outlasting the veil; ends on any touch.
   ================================================================ */
export function playBuild(target: "standard" | "yumi-cosmic"): () => void {
  const r = runner();
  const cosmic = target === "yumi-cosmic";
  const ink = cosmic ? ICE : "#4a4236";
  const W = window.innerWidth;
  const H = window.innerHeight;
  const root = document.createElement("div");
  root.setAttribute("data-mode-build", "");
  root.setAttribute("aria-hidden", "true");
  Object.assign(root.style, { position: "fixed", inset: "0", zIndex: "199", pointerEvents: "none", overflow: "hidden" });
  document.body.appendChild(root);
  const restores: (() => void)[] = [];
  let ended = false;

  /* The page, measured once. */
  const yumi = yumiBox(target);
  const eye = yumi ? eyeOf(yumi, target) : { x: W / 2, y: H * 0.42 };
  const from = eyeAtCover ?? eye;
  eyeAtCover = null;
  const parts: Element[] = cosmic
    ? [
        ...Array.from(document.querySelectorAll("[data-deck-identity], [data-home-hangyumi-key], [data-home-shop-key], [data-home-mode-portal], [data-home-word-yumi-key]")),
        ...Array.from(document.querySelectorAll('[data-arrive="text"]')),
        document.querySelector('[data-coach-target="cosmic-orbit-key"]'),
      ].filter((el): el is Element => !!el)
    : [
        ...Array.from(document.querySelectorAll("[data-home-hangyumi-key], [data-home-shop-key], [data-home-mode-portal]")),
        document.querySelector("[data-home-when]")?.closest("[data-yumi-protected]") ?? null,
        document.querySelector('[data-coach-target="search-field"]'),
        ...Array.from(document.querySelectorAll("[data-home-notice]")),
      ].filter((el): el is Element => !!el);
  const boxes = parts.map((el) => ({ el, box: boxOf(el) })).filter((p): p is { el: Element; box: Box } => !!p.box);

  /* Each part waits, unseen, for the line. */
  const hidden = new Map<Element, Animation>();
  for (const { el } of boxes) {
    const a = el.animate?.([{ opacity: 0 }, { opacity: 0 }], { duration: 10_000, fill: "both" });
    if (a) {
      hidden.set(el, a);
      restores.push(() => a.cancel());
    }
  }

  /* Her eye's light, carried from the cover to where her eye is now, opening out. */
  const glow = layer(root, {
    left: "-60px", top: "-60px", width: "120px", height: "120px", borderRadius: "50%",
    background: cosmic
      ? `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}66 22%, ${ICE}00 62%)`
      : "radial-gradient(circle, #ffffff 0 5%, #ffe2a0 10%, #ffd27a55 24%, #ffd27a00 62%)",
  });
  r.play(glow, [
    { transform: `translate(${from.x}px, ${from.y}px) scale(1)`, opacity: 1 },
    { transform: `translate(${eye.x}px, ${eye.y}px) scale(1.15)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${eye.x}px, ${eye.y}px) scale(2.4)`, opacity: 0 },
  ], { duration: 780, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
  // Cosmic's Yumi comes out of that light: a bloom over her, and she fades up.
  const yumiEl = cosmic ? document.querySelector('[data-arrive="yumi"]') : null;
  if (yumiEl && yumi) {
    const a = yumiEl.animate?.([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "scale(1)" }], {
      duration: 700, delay: 220, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "backwards",
    });
    if (a) restores.push(() => a.cancel());
    const bloom = layer(root, {
      left: `${yumi.left - yumi.width * 0.2}px`, top: `${yumi.top - yumi.height * 0.2}px`, width: `${yumi.width * 1.4}px`, height: `${yumi.height * 1.4}px`,
      borderRadius: "50%", background: `radial-gradient(circle, ${ICE}66 0%, ${ICE}22 40%, ${ICE}00 70%)`, opacity: "0",
    });
    r.play(bloom, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)", offset: 0.35 }, { opacity: 0, transform: "scale(1.15)" }], {
      duration: 900, delay: 180, easing: "ease-out", fill: "both",
    });
  }

  /* The scan line opens out of her eye, up and down the screen. */
  const START = 300;
  const SPEED = Math.max(H - eye.y, eye.y) / 720;
  for (const dir of [-1, 1]) {
    const reach = dir < 0 ? eye.y : H - eye.y;
    const scan = layer(root, {
      left: "0", top: `${eye.y - 1}px`, width: "100%", height: "2px",
      background: cosmic
        ? `linear-gradient(90deg, ${ICE}00, ${ICE}cc 30%, #ffffff 50%, ${ICE}cc 70%, ${ICE}00)`
        : "linear-gradient(90deg, #ffd27a00, #ffd27acc 30%, #fff6e0 50%, #ffd27acc 70%, #ffd27a00)",
      boxShadow: cosmic ? `0 0 18px 3px ${ICE}88` : "0 0 22px 6px #ffd27a77",
      opacity: "0",
    });
    r.play(scan, [
      { transform: "translateY(0) scaleX(0.1)", opacity: 0 },
      { transform: `translateY(${dir * reach * 0.12}px) scaleX(1)`, opacity: 1, offset: 0.12 },
      { opacity: 1, offset: 0.88 },
      { transform: `translateY(${dir * reach}px) scaleX(1)`, opacity: 0 },
    ], { duration: Math.round(reach / SPEED), delay: START, easing: "linear", fill: "both" });
  }
  r.later(START, () => (cosmic ? interfaceSounds.scan() : interfaceSounds.page()));

  r.soon(() => {
    /* Each part: drawn as a blueprint (pencil, in Standard), then set in. */
    boxes.forEach(({ el, box }, i) => {
      const mid = box.top + box.height / 2;
      const reached = START + Math.abs(mid - eye.y) / SPEED;
      const pad = 4;
      const x = box.left - pad;
      const y = box.top - pad;
      const w = box.width + pad * 2;
      const hh = box.height + pad * 2;
      const colour = cosmic ? `${ink}e6` : `${ink}8c`;
      // Four edges, each drawing itself from a corner, round the part.
      const edges: [Point, Point][] = [
        [{ x, y }, { x: x + w, y }],
        [{ x: x + w, y }, { x: x + w, y: y + hh }],
        [{ x: x + w, y: y + hh }, { x, y: y + hh }],
        [{ x, y: y + hh }, { x, y }],
      ];
      const drawn: HTMLElement[] = [];
      edges.forEach(([a, b], k) => {
        const seg = line(root, a, b, colour, cosmic ? 1 : 0.9);
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        r.play(seg, [{ transform: `rotate(${angle}deg) scaleX(0)` }, { transform: `rotate(${angle}deg) scaleX(1)` }], {
          duration: 150, delay: reached + k * 70, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both",
        });
        drawn.push(seg);
      });
      // Blueprint corner ticks in Cosmic: still, fading in with the edges.
      if (cosmic) {
        const tick = Math.min(10, w / 4, hh / 4);
        for (const [cx, cy, sx, sy] of [[x - 3, y - 3, 1, 1], [x + w + 3, y - 3, -1, 1], [x + w + 3, y + hh + 3, -1, -1], [x - 3, y + hh + 3, 1, -1]] as const) {
          const corner = layer(root, {
            left: `${sx > 0 ? cx : cx - tick}px`, top: `${sy > 0 ? cy : cy - tick}px`, width: `${tick}px`, height: `${tick}px`,
            borderTop: sy > 0 ? `1.2px solid ${ink}` : "none", borderBottom: sy < 0 ? `1.2px solid ${ink}` : "none",
            borderLeft: sx > 0 ? `1.2px solid ${ink}` : "none", borderRight: sx < 0 ? `1.2px solid ${ink}` : "none",
            opacity: "0",
          });
          drawn.push(corner);
          r.play(corner, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: reached + 100, fill: "both" });
        }
      }
      // The drawing goes as the part is set in.
      drawn.forEach((d) => r.play(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 360, delay: reached + 520, easing: "ease-in", fill: "forwards" }));
      // Set in: up out of the drawing, with a light crossing it once.
      const fillAt = reached + 300;
      r.later(fillAt, () => {
        if (ended) return;
        hidden.get(el)?.cancel();
        el.animate?.([
          { opacity: 0, transform: "translateY(6px) scale(0.985)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ], { duration: 460, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" });
        const sheen = layer(root, {
          left: `${box.left}px`, top: `${box.top}px`, width: `${Math.max(40, box.width * 0.35)}px`, height: `${box.height}px`,
          background: cosmic
            ? `linear-gradient(100deg, ${ICE}00, ${ICE}4d 50%, ${ICE}00)`
            : "linear-gradient(100deg, #fff6e000, #fff6e0b3 50%, #fff6e000)",
          opacity: "0",
        });
        r.play(sheen, [
          { transform: "translateX(-40%)", opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: `translateX(${box.width / Math.max(40, box.width * 0.35) * 100 + 40}%)`, opacity: 0 },
        ], { duration: 520, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
        if (i % 2 === 0) interfaceSounds.land(1, cosmic);
      });
    });
  });

  // Standard's capsules come out of her, as on any arrival.
  if (!cosmic) requestCapsuleThrow(START + 200);

  const longest = boxes.reduce((most, { box }) => Math.max(most, START + Math.abs(box.top + box.height / 2 - eye.y) / SPEED + 950), 1400);
  const end = () => {
    if (ended) return;
    ended = true;
    window.removeEventListener("pointerdown", end, true);
    window.removeEventListener("keydown", end, true);
    r.stop();
    restores.forEach((restore) => restore());
    root.remove();
  };
  window.addEventListener("pointerdown", end, true);
  window.addEventListener("keydown", end, true);
  r.later(longest, end);
  return end;
}
