import { requestCapsuleThrow } from "@/lib/home/capsuleThrow";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   Crossing between the two homes (Chi, 2026-12-02: 一般模式到 cosmic 模式
   的動畫應該要更酷; 日落入夜, Yumi 變身, 全像建構 — and the way back too)

   Into Cosmic, over the Standard home while the veil comes up:
     日落入夜 — the sky runs gold → amber → violet → night; the sun goes down
       behind the gold horizon Yumi stands on; the capsules lift off and
       rise into the sky as stars, and lines join them into a constellation;
       the rest of the stars come out.
     Yumi 變身 — the lights round her go off one by one (the keys, the
       greeting, the search), a ring of light passes down her, and her eye
       lights ice blue: by the time the night is whole, that eye is all
       there is on the screen.
   Then, as the veil lifts off the Cosmic home:
     全像建構 — her eye's light goes to where her eye now is; a scan line
       opens out of it up and down the screen; each part of the deck is drawn
       as a blueprint where the line passes — fine ice lines, corner ticks —
       and fills in as obsidian glass, with a latch's click.

   Back to Standard, the same in reverse: the night pales through violet and
   amber to morning as the sun comes up over the horizon; the stars fall to
   where the capsules float; her ice eye cools to gold; and the Standard
   home is drawn in pencil where a warm light passes, then filled in as
   paper — and the capsules are thrown from her as on any arrival.

   The cover and the dawn draw inside the veil (they go with it); the build
   lays its lines over the page and moves the home's own parts by
   opacity/filter/clip-path only, ending on any touch. Reduced motion: the
   context never starts a crossing, so none of this runs.
   ========================================================= */

const ICE = "#b8e8e5";
const GOLD = "#e8b04a";
const NIGHT = "#08090b";
const PAPER = "#f4f1ea";

type Point = { x: number; y: number };

let holeRegistered = false;
/** `--crossing-hole` as a length, so the night's pool round Yumi can close. */
function registerHole() {
  if (holeRegistered) return;
  holeRegistered = true;
  try {
    (CSS as unknown as { registerProperty?: (d: object) => void }).registerProperty?.({
      name: "--crossing-hole",
      syntax: "<length>",
      // Set on the veil, read by each wash inside it.
      inherits: true,
      initialValue: "0px",
    });
  } catch {
    /* Registered already (another document, a hot reload). */
  }
}

/** Where Yumi's eye was when the cover ended: the build starts from there. */
let eyeAtCover: Point | null = null;

function rect(el: Element | null | undefined): DOMRect | null {
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return null;
  if (box.bottom < 0 || box.top > window.innerHeight) return null;
  if (getComputedStyle(el).visibility === "hidden") return null;
  return box;
}

function spot(parent: HTMLElement, style: Partial<CSSStyleDeclaration>, tag = "i") {
  const el = document.createElement(tag);
  Object.assign(el.style, { position: "absolute", pointerEvents: "none" }, style);
  parent.appendChild(el);
  return el;
}

/** Seeded, so a crossing's sky is the same each time it is seen. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The sky goes behind her: her place is cut out of it, softly. */
function behind(sky: HTMLElement, yumi: DOMRect | null) {
  if (!yumi) return;
  const mask = `radial-gradient(ellipse ${yumi.width * 0.5}px ${yumi.height * 0.5}px at ${yumi.left + yumi.width / 2}px ${yumi.top + yumi.height / 2}px, transparent 82%, #000 100%)`;
  sky.style.maskImage = mask;
  sky.style.setProperty("-webkit-mask-image", mask);
}

function yumiBox(target: "standard" | "yumi-cosmic"): DOMRect | null {
  return target === "standard"
    ? rect(document.querySelector("[data-yumi-figure]"))
    : rect(document.querySelector("[data-cosmic-yumi-live]")) ?? rect(document.querySelector('[data-arrive="yumi"]'));
}

function eyeOf(box: DOMRect, target: "standard" | "yumi-cosmic"): Point {
  // Her eye sits right of centre in the mark, a little above the middle.
  return target === "standard"
    ? { x: box.left + box.width * 0.62, y: box.top + box.height * 0.46 }
    : { x: box.left + box.width * 0.58, y: box.top + box.height * 0.42 };
}

type Runner = {
  play: (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => Animation | undefined;
  later: (ms: number, run: () => void) => void;
  stop: () => void;
};

function runner(): Runner {
  const animations: Animation[] = [];
  const timers: number[] = [];
  return {
    play(el, frames, options) {
      const a = el.animate?.(frames, options);
      if (a) animations.push(a);
      return a;
    },
    later(ms, run) {
      timers.push(window.setTimeout(run, ms));
    },
    stop() {
      timers.forEach((timer) => window.clearTimeout(timer));
      animations.forEach((a) => a.cancel());
    },
  };
}

/* ================================================================
   Into Cosmic: dusk, and Yumi's change. Inside the veil, `ms` long;
   the veil must be wholly night by the end.
   ================================================================ */
export function playDusk(stage: HTMLElement, ms: number): () => void {
  const r = runner();
  const at = (f: number) => Math.round(ms * f);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const yumi = yumiBox("standard");
  const eye = yumi ? eyeOf(yumi, "standard") : { x: W / 2, y: H * 0.42 };
  const floor = rect(document.querySelector("[data-yumi-floor]"));
  const horizon = floor ? floor.top + floor.height / 2 : yumi ? yumi.bottom : H * 0.55;
  const restores: (() => void)[] = [];

  /* The sky: three washes over the page, the last of them night. */
  /* The pool round Yumi: every wash keeps her lit until the night closes
     it, so the page dims round her rather than over her. */
  registerHole();
  const big = Math.max(120, (yumi?.width ?? 140) * 0.95);
  stage.style.setProperty("--crossing-hole", `${big}px`);
  /* Washes dim her pool a little (a lamp in a dusk room, not a cut-out);
     the night keeps it clear until it closes. */
  const mask = `radial-gradient(circle at ${eye.x}px ${eye.y}px, rgb(0 0 0 / 0.38) calc(var(--crossing-hole) * 0.55), #000 calc(var(--crossing-hole) + 120px))`;
  const nightMask = `radial-gradient(circle at ${eye.x}px ${eye.y}px, transparent calc(var(--crossing-hole) * 0.7), #000 calc(var(--crossing-hole) + 90px))`;
  const wash = (background: string, from: number, to: number, pooled: boolean) => {
    const el = spot(stage, { inset: "0", background, opacity: "0" });
    if (pooled) {
      el.style.maskImage = mask;
      el.style.setProperty("-webkit-mask-image", mask);
    }
    r.play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: at(to - from), delay: at(from), easing: "ease-in-out", fill: "both" });
    return el;
  };
  const h = (horizon / H) * 100;
  // Golden hour: the light warms and the horizon goes amber; the page shows.
  wash(`linear-gradient(180deg, #f7d79a14 0%, #f6c37a40 ${h - 22}%, #f0985470 ${h}%, #c46a4a2e 100%)`, 0, 0.34, false);
  // Dusk: violet over the sky, rose at the horizon, the page dim but there.
  wash(`linear-gradient(180deg, #1e1a3ab8 0%, #4a3264a6 ${h - 18}%, #a8587499 ${h}%, #2a1d36b8 100%)`, 0.24, 0.6, true);
  // Night, with a pool left round her that closes last.
  const night = spot(stage, {
    inset: "0",
    background: `radial-gradient(ellipse 75% 38% at 90% 0%, rgb(125 77 116 / 0.11), transparent 75%), radial-gradient(ellipse 65% 35% at 0% 90%, rgb(105 143 134 / 0.055), transparent 75%), ${NIGHT}`,
    opacity: "0",
  });
  night.style.maskImage = nightMask;
  night.style.setProperty("-webkit-mask-image", nightMask);
  r.play(night, [{ opacity: 0 }, { opacity: 1 }], {
    duration: at(0.34),
    delay: at(0.4),
    easing: "cubic-bezier(0.5, 0, 0.3, 1)",
    fill: "both",
  });
  // The pool closes on her last, on the stage so every wash closes with it.
  r.play(stage, [{ "--crossing-hole": `${big}px` } as Keyframe, { "--crossing-hole": "0px" } as Keyframe], {
    duration: at(0.26),
    delay: at(0.72),
    easing: "cubic-bezier(0.6, 0, 0.4, 1)",
    fill: "both",
  });

  /* The sun, going down behind the horizon. */
  const sky = spot(stage, { left: "0", top: "0", width: "100%", height: `${horizon}px`, overflow: "hidden" });
  const sunSize = Math.min(120, W * 0.26);
  // Beside her, half off the edge if it must be; never in front of her.
  const sunX = Math.min(W - sunSize * 0.42, (yumi?.right ?? eye.x + 70) + sunSize * 0.38);
  behind(sky, yumi);
  const sun = spot(sky, {
    left: `${sunX - sunSize / 2}px`,
    top: `${horizon - sunSize * 2.2}px`,
    width: `${sunSize}px`,
    height: `${sunSize}px`,
    borderRadius: "50%",
    background: "radial-gradient(circle at 50% 45%, #fff7dc 0%, #ffd98a 38%, #ff9f52 70%, #ff7a3a 100%)",
    boxShadow: "0 0 40px 14px #ffb36a88, 0 0 120px 40px #ff8a4a44",
  });
  r.play(
    sun,
    [
      { translate: "0 0", filter: "saturate(1) brightness(1.05)", opacity: 1 },
      { translate: `0 ${sunSize * 1.4}px`, filter: "saturate(1.3) brightness(0.95)", opacity: 1, offset: 0.6 },
      { translate: `0 ${sunSize * 2.4}px`, filter: "saturate(1.5) brightness(0.7)", opacity: 0.8 },
    ],
    { duration: at(0.62), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" },
  );
  // Its path of light on the glossy floor below the horizon, shimmering.
  const path = spot(stage, {
    left: `${sunX - sunSize * 0.32}px`,
    top: `${horizon + 2}px`,
    width: `${sunSize * 0.64}px`,
    height: `${Math.min(130, H - horizon)}px`,
    background: "repeating-linear-gradient(180deg, #ffc98acc 0 3px, #ffc98a00 3px 9px)",
    maskImage: "linear-gradient(180deg, #000, transparent), radial-gradient(ellipse 50% 100% at 50% 0%, #000, transparent)",
    filter: "blur(0.6px)",
    opacity: "0",
  });
  path.style.setProperty("-webkit-mask-image", "linear-gradient(180deg, #000, transparent)");
  r.play(path, [{ opacity: 0, scale: "1 0.6" }, { opacity: 0.75, scale: "1 1", offset: 0.3 }, { opacity: 0.6, scale: "0.8 1.05", offset: 0.6 }, { opacity: 0, scale: "0.4 0.9" }], {
    duration: at(0.6),
    delay: at(0.05),
    easing: "ease-in-out",
    fill: "both",
  });
  r.play(path, [{ translate: "0 0" }, { translate: "0 3px" }, { translate: "0 0" }], { duration: 420, iterations: 4, delay: at(0.05) });

  // The horizon glows as the sun touches it, and the glow goes.
  r.play(
    spot(stage, {
      left: "0",
      top: `${horizon - 60}px`,
      width: "100%",
      height: "120px",
      background: `radial-gradient(ellipse 60% 50% at ${(sunX / W) * 100}% 50%, #ffb06aaa, #ff8a4a00 70%)`,
      opacity: "0",
    }),
    [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }],
    { duration: at(0.5), delay: at(0.22), easing: "ease-in-out", fill: "both" },
  );

  /* The capsules lift off into the sky as stars, and join up. */
  const canvas = document.querySelector<HTMLElement>("[data-capsule-canvas]");
  if (canvas) {
    const a = canvas.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: at(0.2), delay: at(0.08), fill: "forwards" });
    if (a) restores.push(() => a.cancel());
  }
  const random = seeded(7);
  const lifted: Point[] = [];
  const capsules = Array.from(document.querySelectorAll("[data-floating-cookie]"))
    .map((el) => rect(el))
    .filter((box): box is DOMRect => !!box)
    .slice(0, 10);
  capsules.forEach((box, i) => {
    const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const to = { x: from.x + (random() - 0.5) * 40, y: Math.max(40, Math.min(from.y, horizon) - 120 - random() * 200) };
    lifted.push(to);
    const star = spot(stage, {
      left: "0",
      top: "0",
      width: "14px",
      height: "14px",
      margin: "-7px",
      borderRadius: "50%",
      background: "radial-gradient(circle, #ffffff 0 18%, #fff3d0 30%, #ffe2a066 55%, transparent 72%)",
      zIndex: "3",
    });
    r.play(
      star,
      [
        { translate: `${from.x}px ${from.y}px`, scale: "2.4", opacity: 0 },
        { translate: `${from.x}px ${from.y}px`, scale: "2", opacity: 1, offset: 0.12 },
        { translate: `${to.x}px ${to.y}px`, scale: "0.7", opacity: 1 },
      ],
      { duration: at(0.42), delay: at(0.1 + i * 0.025), easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
    );
    // A trail of light behind it as it rises, fading.
    for (let g = 1; g <= 4; g++) {
      const ghost = spot(stage, {
        left: "0",
        top: "0",
        width: `${12 - g * 2}px`,
        height: `${12 - g * 2}px`,
        margin: `${-(6 - g)}px`,
        borderRadius: "50%",
        background: "radial-gradient(circle, #fff6dcee 0 20%, #ffe2a055 55%, transparent 72%)",
        filter: `blur(${g * 0.7}px)`,
        zIndex: "3",
      });
      r.play(
        ghost,
        [
          { translate: `${from.x}px ${from.y}px`, opacity: 0 },
          { translate: `${from.x}px ${from.y}px`, opacity: 0.75 - g * 0.15, offset: 0.12 },
          { translate: `${to.x}px ${to.y}px`, opacity: 0.6 - g * 0.12, offset: 0.92 },
          { translate: `${to.x}px ${to.y}px`, opacity: 0 },
        ],
        { duration: at(0.42), delay: at(0.1 + i * 0.025) + g * 38, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
      );
    }
    // Then it twinkles where it has come to rest.
    r.play(star, [{ filter: "brightness(1)" }, { filter: "brightness(1.8)" }, { filter: "brightness(1)" }], {
      duration: 600,
      delay: at(0.55 + i * 0.02),
      iterations: 3,
    });
  });
  // A constellation: each star to its nearest neighbour not yet joined.
  if (lifted.length > 1) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    Object.assign(svg.style, { position: "absolute", inset: "0", width: "100%", height: "100%", zIndex: "2", pointerEvents: "none" });
    const order = [lifted[0]];
    const left = lifted.slice(1);
    while (left.length) {
      const last = order[order.length - 1];
      left.sort((p, q) => Math.hypot(p.x - last.x, p.y - last.y) - Math.hypot(q.x - last.x, q.y - last.y));
      order.push(left.shift()!);
    }
    svg.innerHTML = `<polyline points="${order.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="${ICE}" stroke-opacity="0.55" stroke-width="0.9" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`;
    stage.appendChild(svg);
    r.play(svg.firstElementChild!, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
      duration: at(0.32),
      delay: at(0.56),
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "both",
    });
  }
  // The rest of the night's stars, coming out.
  for (let i = 0; i < 46; i++) {
    const size = 1 + random() * 1.8;
    r.play(
      spot(stage, {
        left: `${random() * W}px`,
        top: `${random() * horizon * 0.92}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: "#fff",
        boxShadow: size > 2 ? `0 0 4px ${ICE}` : "none",
        opacity: "0",
        zIndex: "2",
      }),
      [{ opacity: 0 }, { opacity: 0.4 + random() * 0.6 }],
      { duration: 260, delay: at(0.38 + random() * 0.42), easing: "ease-out", fill: "both" },
    );
  }
  // A few brighter ones, with a soft halo, breathing slowly.
  for (let i = 0; i < 7; i++) {
    const halo = spot(stage, {
      left: `${random() * W}px`,
      top: `${20 + random() * horizon * 0.7}px`,
      width: "18px",
      height: "18px",
      margin: "-9px",
      borderRadius: "50%",
      background: `radial-gradient(circle, #ffffff 0 10%, ${ICE}88 22%, ${ICE}00 70%)`,
      opacity: "0",
      zIndex: "2",
    });
    r.play(halo, [{ opacity: 0, scale: "0.6" }, { opacity: 1, scale: "1" }, { opacity: 0.55, scale: "0.85" }, { opacity: 1, scale: "1" }], {
      duration: 1400,
      delay: at(0.5 + random() * 0.3),
      easing: "ease-in-out",
      fill: "both",
    });
  }
  // A shooting star, as the night falls.
  const meteorLength = Math.min(170, W * 0.42);
  const meteor = spot(stage, {
    left: "0",
    top: "0",
    width: `${meteorLength}px`,
    height: "2px",
    marginTop: "-1px",
    borderRadius: "2px",
    background: `linear-gradient(90deg, ${ICE}00, ${ICE}66 60%, #ffffff)`,
    boxShadow: `0 0 8px ${ICE}aa`,
    transformOrigin: "100% 50%",
    rotate: "24deg",
    opacity: "0",
    zIndex: "3",
  });
  const mx = W * 0.18;
  const my = Math.max(30, horizon * 0.12);
  r.play(
    meteor,
    [
      { translate: `${mx - meteorLength}px ${my}px`, opacity: 0, scale: "0.3 1" },
      { opacity: 1, scale: "1 1", offset: 0.25 },
      { translate: `${mx + W * 0.45 - meteorLength}px ${my + W * 0.2}px`, opacity: 0, scale: "0.6 1" },
    ],
    { duration: 620, delay: at(0.66), easing: "cubic-bezier(0.3, 0, 0.6, 1)", fill: "both" },
  );

  /* Yumi's change: the lights round her go off, one by one. */
  const lights = [
    ...Array.from(document.querySelectorAll("[data-home-hangyumi-key], [data-home-shop-key], [data-home-word-yumi-key]")),
    document.querySelector("[data-home-when]")?.closest("[data-yumi-protected]") ?? null,
    document.querySelector('[data-coach-target="search-field"]'),
    ...Array.from(document.querySelectorAll("[data-home-notice]")),
  ].filter((el): el is Element => !!el && !!rect(el));
  lights.forEach((el, i) => {
    const when = at(0.2) + i * Math.min(90, at(0.4) / Math.max(1, lights.length));
    const a = el.animate?.(
      [{ opacity: 1, filter: "brightness(1)" }, { opacity: 0.85, filter: "brightness(1.4)", offset: 0.15 }, { opacity: 0.12, filter: "brightness(0.6)" }],
      { duration: 240, delay: when, easing: "ease-in", fill: "forwards" },
    );
    if (a) restores.push(() => a.cancel());
    r.later(when, () => interfaceSounds.tap());
  });
  // A ring of light passes down her.
  if (yumi) {
    const ring = spot(stage, {
      left: `${yumi.left - yumi.width * 0.08}px`,
      top: `${yumi.top}px`,
      width: `${yumi.width * 1.16}px`,
      height: "26px",
      marginTop: "-13px",
      borderRadius: "50%",
      border: `1.5px solid ${ICE}`,
      boxShadow: `0 0 16px 2px ${ICE}aa, inset 0 0 12px ${ICE}66`,
      opacity: "0",
      zIndex: "4",
    });
    r.play(
      ring,
      [
        { translate: "0 0", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        { translate: `0 ${yumi.height}px`, opacity: 0 },
      ],
      { duration: at(0.3), delay: at(0.44), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" },
    );
  }
  // Her eye lights, ice; it stays on through the swap.
  const glow = spot(stage, {
    left: `${eye.x}px`,
    top: `${eye.y}px`,
    width: "120px",
    height: "120px",
    margin: "-60px",
    borderRadius: "50%",
    background: `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}66 22%, ${ICE}00 62%)`,
    opacity: "0",
    zIndex: "5",
  });
  glow.setAttribute("data-crossing-eye", "");
  r.play(
    glow,
    [
      { opacity: 0, scale: "0.2" },
      { opacity: 1, scale: "1.25", offset: 0.4 },
      { opacity: 1, scale: "1" },
    ],
    { duration: at(0.3), delay: at(0.7), easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "both" },
  );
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
  const yumi = yumiBox("yumi-cosmic");
  const eye = yumi ? eyeOf(yumi, "yumi-cosmic") : { x: W / 2, y: H * 0.4 };
  const horizonEl = rect(document.querySelector("[data-deck-horizon]"));
  const horizon = horizonEl ? horizonEl.top : yumi ? yumi.bottom : H * 0.55;
  const random = seeded(11);

  const wash = (background: string, from: number, to: number) =>
    r.play(spot(stage, { inset: "0", background, opacity: "0" }), [{ opacity: 0 }, { opacity: 1 }], {
      duration: at(to - from),
      delay: at(from),
      easing: "ease-in-out",
      fill: "both",
    });
  // Night thinning: deep indigo, then rose and gold at the horizon, then
  // the gold of full morning, and only then the paper.
  const h = (horizon / H) * 100;
  wash(`linear-gradient(180deg, #14132ae6 0%, #2e2752e0 ${h - 22}%, #6a3f6ed9 ${h}%, #1c1730ee 100%)`, 0, 0.26);
  wash(`linear-gradient(180deg, #3a3466e0 0%, #9a5d86d9 ${h - 20}%, #f08e7ce0 ${h - 4}%, #ffc48ae6 ${h}%, #5a3a4ee0 100%)`, 0.18, 0.46);
  wash(`linear-gradient(180deg, #f6d7b8f0 0%, #fbd3a0f2 ${h - 14}%, #ffd08af5 ${h}%, #f4e2c8f5 100%)`, 0.4, 0.72);
  wash(`radial-gradient(120% 70% at 12% -8%, rgb(255 255 255 / 0.75) 0%, rgb(255 255 255 / 0) 62%), ${PAPER}`, 0.7, 1);

  // The morning star, last of the night to go.
  const venus = spot(stage, {
    left: `${W * 0.2}px`,
    top: `${Math.max(40, horizon * 0.2)}px`,
    width: "22px",
    height: "22px",
    margin: "-11px",
    borderRadius: "50%",
    background: "radial-gradient(circle, #ffffff 0 12%, #fff2d6aa 26%, #fff2d600 70%)",
    zIndex: "3",
  });
  r.play(venus, [{ opacity: 1, scale: "1" }, { opacity: 0.85, scale: "1.15", offset: 0.5 }, { opacity: 0, scale: "0.8" }], {
    duration: at(0.78),
    easing: "ease-in",
    fill: "both",
  });

  /* The sun, coming up over the horizon. */
  const sky = spot(stage, { left: "0", top: "0", width: "100%", height: `${horizon}px`, overflow: "hidden" });
  const sunSize = Math.min(120, W * 0.26);
  const sunX = Math.max(sunSize * 0.42, (yumi?.left ?? eye.x - 70) - sunSize * 0.38);
  behind(sky, yumi);
  const sun = spot(sky, {
    left: `${sunX - sunSize / 2}px`,
    top: `${horizon + sunSize * 0.3}px`,
    width: `${sunSize}px`,
    height: `${sunSize}px`,
    borderRadius: "50%",
    background: "radial-gradient(circle at 50% 45%, #fffaf0 0%, #ffe7a8 40%, #ffbf6a 75%, #ff9c52 100%)",
    boxShadow: "0 0 40px 14px #ffc47a88, 0 0 140px 50px #ffd59a55",
    opacity: "0",
  });
  r.play(
    sun,
    [
      { translate: "0 0", opacity: 0.7, filter: "saturate(1.4) brightness(0.8)" },
      { translate: `0 ${-sunSize * 1.4}px`, opacity: 1, filter: "saturate(1.2) brightness(1)", offset: 0.55 },
      { translate: `0 ${-sunSize * 2.6}px`, opacity: 1, filter: "saturate(1) brightness(1.1)" },
    ],
    { duration: at(0.75), delay: at(0.12), easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "both" },
  );

  /* The stars come down to where the capsules will float. */
  const PLACES = [[.19,.315],[.82,.32],[.16,.53],[.82,.55],[.68,.23],[.14,.83],[.87,.85],[.45,.29],[.9,.66],[.08,.665]];
  PLACES.forEach(([px, py], i) => {
    const to = { x: px * W, y: py * H };
    const from = { x: to.x + (random() - 0.5) * 60, y: Math.max(30, to.y - 160 - random() * 160) };
    const star = spot(stage, {
      left: "0",
      top: "0",
      width: "16px",
      height: "16px",
      margin: "-8px",
      borderRadius: "50%",
      background: "radial-gradient(circle, #ffffff 0 16%, #e0f6f4 28%, #b8e8e555 55%, transparent 72%)",
      zIndex: "3",
    });
    r.play(
      star,
      [
        { translate: `${from.x}px ${from.y}px`, scale: "0.6", opacity: 0, filter: "hue-rotate(0deg)" },
        { opacity: 1, offset: 0.15 },
        { translate: `${to.x}px ${to.y}px`, scale: "1.8", opacity: 1, filter: "sepia(1) saturate(3) hue-rotate(-12deg)", offset: 0.85 },
        { translate: `${to.x}px ${to.y}px`, scale: "1.4", opacity: 0 },
      ],
      { duration: at(0.62), delay: at(0.06 + i * 0.022), easing: "cubic-bezier(0.5, 0, 0.3, 1)", fill: "both" },
    );
  });

  /* Her ice eye cools to gold, and a ring of light passes up her. */
  if (yumi) {
    const ring = spot(stage, {
      left: `${yumi.left - yumi.width * 0.08}px`,
      top: `${yumi.bottom}px`,
      width: `${yumi.width * 1.16}px`,
      height: "26px",
      marginTop: "-13px",
      borderRadius: "50%",
      border: `1.5px solid ${GOLD}`,
      boxShadow: `0 0 16px 2px ${GOLD}aa, inset 0 0 12px ${GOLD}66`,
      opacity: "0",
      zIndex: "4",
    });
    r.play(
      ring,
      [
        { translate: "0 0", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        { translate: `0 ${-yumi.height}px`, opacity: 0 },
      ],
      { duration: at(0.32), delay: at(0.2), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" },
    );
  }
  const glow = spot(stage, {
    left: `${eye.x}px`,
    top: `${eye.y}px`,
    width: "110px",
    height: "110px",
    margin: "-55px",
    borderRadius: "50%",
    background: `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}55 24%, ${ICE}00 62%)`,
    zIndex: "5",
  });
  r.play(
    glow,
    [
      { opacity: 1, filter: "hue-rotate(0deg) saturate(1)" },
      { opacity: 1, filter: "sepia(1) saturate(4) hue-rotate(-10deg)", offset: 0.55 },
      { opacity: 0, filter: "sepia(1) saturate(4) hue-rotate(-10deg)" },
    ],
    { duration: at(0.7), delay: at(0.05), easing: "ease-in-out", fill: "both" },
  );
  // Rays from the risen sun, turning slowly, and motes of light in the air.
  const rays = spot(stage, {
    left: `${sunX - sunSize * 2}px`,
    // Centred where the sun comes to rest (its top ends 2.6 sizes up from
    // 0.3 below the horizon: its centre 1.8 sizes above it).
    top: `${horizon - sunSize * 1.8 - sunSize * 2}px`,
    width: `${sunSize * 4}px`,
    height: `${sunSize * 4}px`,
    borderRadius: "50%",
    background: "repeating-conic-gradient(from 0deg, #fff3d055 0deg 4deg, #fff3d000 4deg 15deg)",
    maskImage: "radial-gradient(circle, #000 18%, transparent 68%)",
    opacity: "0",
    zIndex: "1",
  });
  rays.style.setProperty("-webkit-mask-image", "radial-gradient(circle, #000 18%, transparent 68%)");
  r.play(rays, [{ opacity: 0, rotate: "0deg" }, { opacity: 0.9, rotate: "10deg", offset: 0.5 }, { opacity: 0.5, rotate: "20deg" }], {
    duration: at(0.55),
    delay: at(0.45),
    easing: "ease-out",
    fill: "both",
  });
  for (let i = 0; i < 20; i++) {
    const x = random() * W;
    const y = horizon * 0.3 + random() * (H - horizon * 0.3);
    const size = 2 + random() * 3;
    r.play(
      spot(stage, {
        left: `${x}px`,
        top: `${y}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: "radial-gradient(circle, #fffaf0, #ffdca066 60%, transparent)",
        opacity: "0",
        zIndex: "4",
      }),
      [
        { opacity: 0, translate: "0 0" },
        { opacity: 0.9, offset: 0.3 },
        { opacity: 0, translate: `${(random() - 0.5) * 30}px ${-30 - random() * 50}px` },
      ],
      { duration: at(0.5), delay: at(0.38 + random() * 0.3), easing: "ease-out", fill: "both" },
    );
  }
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
  const layer = document.createElement("div");
  layer.setAttribute("data-mode-build", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "199", pointerEvents: "none", overflow: "hidden" });
  document.body.appendChild(layer);
  const restores: (() => void)[] = [];
  let ended = false;

  const yumi = yumiBox(target);
  const eye = yumi ? eyeOf(yumi, target) : { x: W / 2, y: H * 0.42 };
  const from = eyeAtCover ?? eye;
  eyeAtCover = null;

  /* The parts, in reading order. */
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
  const boxes = parts
    .map((el) => ({ el, box: rect(el) }))
    .filter((part): part is { el: Element; box: DOMRect } => !!part.box);

  // Hidden until the line reaches them.
  const hidden = new Map<Element, Animation>();
  for (const { el } of boxes) {
    const a = el.animate?.([{ opacity: 0 }, { opacity: 0 }], { duration: 10_000, fill: "both" });
    if (a) {
      hidden.set(el, a);
      restores.push(() => a.cancel());
    }
  }

  /* Her eye's light, carried over from the cover to where her eye is now. */
  const glow = spot(layer, {
    left: "0",
    top: "0",
    width: "120px",
    height: "120px",
    margin: "-60px",
    borderRadius: "50%",
    background: cosmic
      ? `radial-gradient(circle, #ffffff 0 5%, ${ICE} 9%, ${ICE}66 22%, ${ICE}00 62%)`
      : `radial-gradient(circle, #ffffff 0 5%, #ffe2a0 10%, #ffd27a55 24%, #ffd27a00 62%)`,
  });
  r.play(
    glow,
    [
      { translate: `${from.x}px ${from.y}px`, opacity: 1, scale: "1" },
      { translate: `${eye.x}px ${eye.y}px`, opacity: 1, scale: "1.15", offset: 0.4 },
      { translate: `${eye.x}px ${eye.y}px`, opacity: 0, scale: "2.2" },
    ],
    { duration: 760, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
  );
  // Yumi herself comes out of that light.
  const yumiEl = cosmic ? document.querySelector('[data-arrive="yumi"]') : document.querySelector("[data-yumi-figure]");
  if (cosmic && yumiEl) {
    const a = yumiEl.animate?.(
      [
        { opacity: 0, filter: "blur(10px) brightness(2.2)" },
        { opacity: 1, filter: "blur(3px) brightness(1.5)", offset: 0.5 },
        { opacity: 1, filter: "blur(0px) brightness(1)" },
      ],
      { duration: 700, delay: 220, easing: "ease-out", fill: "backwards" },
    );
    if (a) restores.push(() => a.cancel());
  }

  /* The scan line opens out of her eye, up and down the screen. */
  const START = 300;
  const SPEED = Math.max(H - eye.y, eye.y) / 720; // px per ms: the far edge in 720 ms
  for (const dir of [-1, 1]) {
    const reach = dir < 0 ? eye.y : H - eye.y;
    const line = spot(layer, {
      left: "0",
      top: `${eye.y}px`,
      width: "100%",
      height: "2px",
      marginTop: "-1px",
      background: cosmic
        ? `linear-gradient(90deg, ${ICE}00, ${ICE}cc 30%, #ffffff 50%, ${ICE}cc 70%, ${ICE}00)`
        : "linear-gradient(90deg, #ffd27a00, #ffd27acc 30%, #fff6e0 50%, #ffd27acc 70%, #ffd27a00)",
      boxShadow: cosmic ? `0 0 18px 3px ${ICE}88` : "0 0 22px 6px #ffd27a77",
      opacity: "0",
    });
    r.play(
      line,
      [
        { translate: "0 0", opacity: 0, scale: "0.1 1" },
        { opacity: 1, scale: "1 1", offset: 0.12 },
        { opacity: 1, offset: 0.88 },
        { translate: `0 ${dir * reach}px`, opacity: 0, scale: "1 1" },
      ],
      { duration: Math.round(reach / SPEED), delay: START, easing: "linear", fill: "both" },
    );
  }
  r.later(START, () => (cosmic ? interfaceSounds.scan() : interfaceSounds.page()));

  /* Each part: drawn as a blueprint (or pencil), then filled in. */
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  Object.assign(svg.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  layer.appendChild(svg);
  boxes.forEach(({ el, box }, i) => {
    const mid = box.top + box.height / 2;
    const reached = START + Math.abs(mid - eye.y) / SPEED;
    const radius = Math.min(24, Math.min(box.width, box.height) / 2);
    const pad = 4;
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const x = box.left - pad;
    const y = box.top - pad;
    const w = box.width + pad * 2;
    const h = box.height + pad * 2;
    const tick = Math.min(10, w / 4, h / 4);
    g.innerHTML = cosmic
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="none" stroke="${ink}" stroke-width="0.8" stroke-opacity="0.9" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>` +
        `<path d="M${x - 3} ${y + tick}V${y - 3}H${x + tick} M${x + w - tick} ${y - 3}H${x + w + 3}V${y + tick} M${x + w + 3} ${y + h - tick}V${y + h + 3}H${x + w - tick} M${x + tick} ${y + h + 3}H${x - 3}V${y + h - tick}" fill="none" stroke="${ink}" stroke-width="1.2" opacity="0"/>`
      : // Pencil: a slightly loose double stroke.
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="none" stroke="${ink}" stroke-width="0.9" stroke-opacity="0.55" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>` +
        `<rect x="${x + 1.2}" y="${y - 0.8}" width="${w - 1.6}" height="${h + 1}" rx="${radius}" fill="none" stroke="${ink}" stroke-width="0.6" stroke-opacity="0.3" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`;
    svg.appendChild(g);
    const strokes = Array.from(g.querySelectorAll("rect"));
    strokes.forEach((stroke, k) =>
      r.play(stroke, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
        duration: 360,
        delay: reached + k * 60,
        easing: "cubic-bezier(0.4, 0, 0.2, 1)",
        fill: "both",
      }),
    );
    const ticks = g.querySelector("path");
    if (ticks) r.play(ticks, [{ opacity: 0 }, { opacity: 1 }, { opacity: 1 }], { duration: 300, delay: reached + 120, fill: "both" });
    r.play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: reached + 520, easing: "ease-in", fill: "both" });
    // Filled in: glass in Cosmic, paper in Standard.
    const fillAt = reached + 300;
    r.later(fillAt, () => {
      if (ended) return;
      hidden.get(el)?.cancel();
      el.animate?.(
        cosmic
          ? [
              { opacity: 0, filter: "brightness(2.4) blur(2px)", clipPath: "inset(0 0 100% 0)" },
              { opacity: 1, filter: "brightness(1.6) blur(0px)", clipPath: "inset(0 0 0% 0)", offset: 0.55 },
              { opacity: 1, filter: "brightness(1) blur(0px)", clipPath: "inset(0 0 0% 0)" },
            ]
          : [
              { opacity: 0, filter: "sepia(0.6) contrast(0.8)" },
              { opacity: 1, filter: "sepia(0.2) contrast(0.95)", offset: 0.6 },
              { opacity: 1, filter: "none" },
            ],
        { duration: 460, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
      );
      if (i % 2 === 0) interfaceSounds.land(1, cosmic);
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
    layer.remove();
  };
  window.addEventListener("pointerdown", end, true);
  window.addEventListener("keydown", end, true);
  r.later(longest, end);
  return end;
}
