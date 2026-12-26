import { borrowText } from "@/lib/motion/borrowText";
import { scramble } from "@/lib/motion/scramble";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   A looked-up word arriving (Chi, 2026-12-02: 查字結果的開場; all four;
   "要做就要做高級且寫實")

     Yumi 掃描展開 — her eye flares and casts a beam of light down to the
       card, soft at its edges, dust turning in it; the card unfolds from
       its top edge like a folded sheet, in perspective, its underside in
       shadow until it lies flat, and a line of light passes down it. The
       headword decodes; the reading, the meaning and the example rise in.
     金星帶路 — a four-pointed glint with a short trail leaves her, touches
       the headword's speaker (which springs), and settles on the keep key,
       which breathes a gold halo three times: keeping it is next.
     例句逐字點亮 — once the example is in, the marker passes over it word by
       word, silently, as the spoken highlight does, and lets it go.
     收藏落袋 — kept: the word becomes one of Home's own glass capsules
       (lib/home/capsules3d.ts, the same renderer, lit the same way), which
       tumbles from the key to her, clicks open, and sends its letter into
       her eye, as feeding one does.

   Everything is laid over the page with pointer-events off, or moves an
   element by `transform`/`translate`/`scale`/`opacity` only; text is
   decoded on React's own text nodes and handed back. A tap ends it,
   finished. Reduced motion: none of it (the caller checks).
   ========================================================= */

const GOLD = "#8bc4df";
const ICE = "#b8e8e5";
const HIGHLIGHT = "lookup-sweep";

function cosmic() {
  return document.documentElement.dataset.interfaceMode === "yumi-cosmic";
}

function onScreen(el: Element | null): DOMRect | null {
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 4 || box.height < 4) return null;
  if (box.bottom < 0 || box.top > window.innerHeight || box.right < 0 || box.left > window.innerWidth) return null;
  if (getComputedStyle(el).visibility === "hidden") return null;
  return box;
}

/** Her eye, if she is on screen: Home's figure or Cosmic's. */
function yumiEye(): { x: number; y: number; box: DOMRect } | null {
  const yumi = document.querySelector("[data-yumi-figure]") ?? document.querySelector("[data-cosmic-yumi-live]");
  const box = onScreen(yumi);
  if (!box) return null;
  return { x: box.left + box.width * 0.6, y: box.top + box.height * 0.45, box };
}

function overlay(name: string) {
  const layer = document.createElement("div");
  layer.setAttribute(name, "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "70", pointerEvents: "none", overflow: "hidden" });
  document.body.appendChild(layer);
  return layer;
}

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if ((node as Text).nodeValue?.trim()) out.push(node as Text);
  }
  return out;
}

/** A four-pointed glint, drawn once: the star that leads. */
function glint(size: number, ink: string): HTMLElement {
  const el = document.createElement("i");
  Object.assign(el.style, {
    position: "absolute",
    left: `${-size / 2}px`,
    top: `${-size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    background: `radial-gradient(circle, #fff 0 9%, ${ink} 14%, ${ink}55 30%, ${ink}00 62%)`,
  });
  el.innerHTML = `<svg viewBox="-10 -10 20 20" width="${size}" height="${size}" style="position:absolute;inset:0;overflow:visible"><path d="M0-9.5C.6-3 3-.6 9.5 0 3 .6.6 3 0 9.5-.6 3-3 .6-9.5 0-3-.6-.6-3 0-9.5Z" fill="#fff" opacity=".95"/><path d="M0-5.5C.35-1.7 1.7-.35 5.5 0 1.7.35.35 1.7 0 5.5-.35 1.7-1.7.35-5.5 0-1.7-.35-.35-1.7 0-5.5Z" fill="${ink}" transform="rotate(45)" opacity=".7"/></svg>`;
  return el;
}

/** The card's arrival: beam, unfold, decode, rise, the star's lead. */
export function playLookupArrival(card: HTMLElement): () => void {
  const ink = cosmic() ? ICE : GOLD;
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
  const layer = overlay("data-lookup-arrival");

  const box = card.getBoundingClientRect();
  const eye = yumiEye();
  // A beam only when she is above the card, looking down at it.
  const beam = eye && eye.y < box.top - 8 ? eye : null;
  const unfoldAt = beam ? 200 : 0;

  /* ── her eye flares, and the beam ────────────────────── */
  if (beam) {
    interfaceSounds.scan();
    const flare = document.createElement("i");
    const flareSize = Math.max(90, beam.box.width * 0.9);
    Object.assign(flare.style, {
      position: "absolute",
      left: `${beam.x - flareSize / 2}px`,
      top: `${beam.y - flareSize / 2}px`,
      width: `${flareSize}px`,
      height: `${flareSize}px`,
      borderRadius: "50%",
      background: `radial-gradient(circle, #ffffffee 0 4%, ${ink}aa 9%, ${ink}33 26%, ${ink}00 60%)`,
      mixBlendMode: "plus-lighter",
    });
    layer.appendChild(flare);
    play(flare, [{ opacity: 0, scale: "0.3" }, { opacity: 1, scale: "1", offset: 0.25 }, { opacity: 0, scale: "1.4" }], {
      duration: 700,
      easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
      fill: "forwards",
    });

    // A cone from the eye to the card's whole width, soft at the edges and
    // fading toward the card, as light through air.
    const spread = box.width * 0.96;
    const left = box.left + box.width / 2 - spread / 2;
    const height = box.top - beam.y + 10;
    const apex = ((beam.x - left) / spread) * 100;
    const cone = document.createElement("i");
    Object.assign(cone.style, {
      position: "absolute",
      left: `${left}px`,
      top: `${beam.y}px`,
      width: `${spread}px`,
      height: `${height}px`,
      clipPath: `polygon(${apex - 1.5}% 0, ${apex + 1.5}% 0, 100% 100%, 0 100%)`,
      background: `linear-gradient(180deg, ${ink}d0 0%, ${ink}66 35%, ${ink}1c 100%)`,
      maskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)",
      WebkitMaskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)",
      filter: "blur(3px)",
      mixBlendMode: cosmic() ? "plus-lighter" : "normal",
      transformOrigin: `${apex}% 0`,
    });
    layer.appendChild(cone);
    play(
      cone,
      [
        { opacity: 0, transform: "scaleY(0.05)" },
        { opacity: 0.62, transform: "scaleY(1)", offset: 0.3 },
        { opacity: 0.5, transform: "scaleY(1)", offset: 0.65 },
        { opacity: 0, transform: "scaleY(1)" },
      ],
      { duration: 900, easing: "cubic-bezier(0.25, 0.8, 0.3, 1)", fill: "forwards" },
    );
    // Dust turning in it.
    for (let i = 0; i < 9; i++) {
      const mote = document.createElement("i");
      const t = 0.25 + Math.random() * 0.7;
      const across = (Math.random() - 0.5) * spread * t * 0.8;
      const x = beam.x + (box.left + box.width / 2 - beam.x) * t + across;
      const y = beam.y + height * t;
      const r = 1 + Math.random() * 1.6;
      Object.assign(mote.style, {
        position: "absolute",
        left: `${x}px`,
        top: `${y}px`,
        width: `${r * 2}px`,
        height: `${r * 2}px`,
        borderRadius: "50%",
        background: "#fff",
        boxShadow: `0 0 6px ${ink}`,
        opacity: "0",
      });
      layer.appendChild(mote);
      play(
        mote,
        [
          { opacity: 0, translate: "0 0" },
          { opacity: 0.9, offset: 0.3 },
          { opacity: 0, translate: `${(Math.random() - 0.5) * 18}px ${6 + Math.random() * 14}px` },
        ],
        { duration: 700 + Math.random() * 300, delay: 120 + Math.random() * 220, easing: "ease-out", fill: "both" },
      );
    }
  }

  /* ── the card unfolds from its top edge, in perspective ─ */
  const wasPosition = card.style.position;
  if (getComputedStyle(card).position === "static") card.style.position = "relative";
  restores.push(() => {
    card.style.position = wasPosition;
  });
  const UNFOLD = 760;
  play(
    card,
    [
      { transform: "perspective(1100px) rotateX(-78deg)", opacity: 0, offset: 0 },
      { transform: "perspective(1100px) rotateX(-40deg)", opacity: 1, offset: 0.28 },
      { transform: "perspective(1100px) rotateX(4deg)", offset: 0.72 },
      { transform: "perspective(1100px) rotateX(0deg)" },
    ],
    { duration: UNFOLD, delay: unfoldAt, easing: "cubic-bezier(0.22, 0.9, 0.3, 1)", fill: "backwards" },
  );
  card.style.transformOrigin = "50% 0";
  restores.push(() => {
    card.style.transformOrigin = "";
  });
  // Its underside in shadow while it is turned away from the light.
  const shade = document.createElement("span");
  shade.setAttribute("aria-hidden", "true");
  Object.assign(shade.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "5",
    borderRadius: "inherit",
    background: cosmic()
      ? "linear-gradient(180deg, rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.55))"
      : "linear-gradient(180deg, rgb(35 51 73 / 0.04), rgb(35 51 73 / 0.28))",
  });
  card.appendChild(shade);
  restores.push(() => shade.remove());
  play(shade, [{ opacity: 1 }, { opacity: 0.6, offset: 0.4 }, { opacity: 0 }], {
    duration: UNFOLD,
    delay: unfoldAt,
    easing: "ease-out",
    fill: "both",
  });
  // A line of light passes down it once it lies flat.
  const line = document.createElement("i");
  Object.assign(line.style, {
    position: "absolute",
    left: `${box.left + 6}px`,
    top: `${box.top}px`,
    width: `${box.width - 12}px`,
    height: "28px",
    marginTop: "-14px",
    background: `radial-gradient(50% 50% at 50% 50%, #ffffffd0 0, ${ink}66 30%, ${ink}00 70%)`,
    mixBlendMode: cosmic() ? "plus-lighter" : "soft-light",
    opacity: "0",
  });
  layer.appendChild(line);
  const visibleHeight = Math.max(0, Math.min(box.height, window.innerHeight - box.top));
  play(
    line,
    [
      { translate: "0 0", opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { translate: `0 ${visibleHeight * 0.88}px`, opacity: 0.9, offset: 0.88 },
      { translate: `0 ${visibleHeight}px`, opacity: 0 },
    ],
    { duration: 820, delay: unfoldAt + UNFOLD * 0.55, easing: "cubic-bezier(0.4, 0, 0.3, 1)", fill: "both" },
  );

  /* ── the headword decodes ────────────────────────────── */
  const word = card.querySelector("[data-holo-word]");
  if (word && !word.querySelector("ruby")) {
    const nodes = textNodes(word).map(borrowText);
    for (const node of nodes) node.write(scramble(node.original, 0));
    let done = false;
    restores.push(() => {
      if (!done) for (const node of nodes) node.giveBack();
    });
    const begin = performance.now() + unfoldAt + 260;
    let last = 0;
    const tick = (now: number) => {
      const p = (now - begin) / 560;
      if (p >= 1 || now - last > 45) {
        last = now;
        // Another word has come in meanwhile: it is React's now.
        for (const node of nodes) if (!node.write(scramble(node.original, Math.max(0, p)))) done = true;
      }
      if (p >= 1) done = true;
      if (!done && !ended) frames.add(requestAnimationFrame(tick));
    };
    frames.add(requestAnimationFrame(tick));
  }

  /* ── the reading, the meaning, the example rise in ───── */
  card.querySelectorAll<HTMLElement>("[data-lookup-part]").forEach((part, i) => {
    play(
      part,
      [
        { opacity: 0, translate: "0 12px", filter: "blur(3px)" },
        { opacity: 1, translate: "0 0", filter: "blur(0px)" },
      ],
      { duration: 480, delay: unfoldAt + 420 + i * 120, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
    );
  });

  /* ── the star's lead: speaker, then keep ─────────────── */
  const speakEl = card.querySelector<HTMLElement>("[data-lookup-speak] button") ?? card.querySelector<HTMLElement>("[data-lookup-speak]");
  const keep = card.querySelector<HTMLElement>('[data-coach-target="save-word"]:not(:disabled)');
  const starAt = unfoldAt + UNFOLD + 180;
  const HOP = 420;
  later(starAt, () => {
    const from = beam ?? { x: box.left + 24, y: box.top + 24 };
    const stops = [speakEl, keep]
      .map((el) => (el ? { el, box: onScreen(el) } : null))
      .filter((stop): stop is { el: HTMLElement; box: DOMRect } => !!stop?.box);
    if (!stops.length) return;
    const points = [from, ...stops.map(({ box: b }) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 }))];
    // A gentle curve between stops: each hop bows a little to one side.
    const path: Keyframe[] = [];
    const STEPS = 10;
    for (let s = 0; s < points.length - 1; s++) {
      const a = points[s];
      const b = points[s + 1];
      const bow = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.22) * (s % 2 ? -1 : 1);
      const nx = -(b.y - a.y);
      const ny = b.x - a.x;
      const nl = Math.hypot(nx, ny) || 1;
      for (let k = 0; k <= STEPS; k++) {
        if (s > 0 && k === 0) continue;
        const t = k / STEPS;
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const lift = Math.sin(Math.PI * e) * bow;
        path.push({
          translate: `${a.x + (b.x - a.x) * e + (nx / nl) * lift}px ${a.y + (b.y - a.y) * e + (ny / nl) * lift}px`,
          offset: (s + t) / (points.length - 1),
          opacity: s === 0 && k === 0 ? 0 : 1,
        });
      }
    }
    // The glint, and a short trail of fainter, smaller copies behind it.
    for (let g = 4; g >= 0; g--) {
      const star = glint(g === 0 ? 22 : 18 - g * 2.5, GOLD);
      star.style.opacity = "0";
      if (g > 0) star.style.filter = `blur(${g * 0.6}px)`;
      layer.appendChild(star);
      const trail = g === 0 ? 1 : 0.5 - g * 0.1;
      play(
        star,
        path.map((f) => ({ ...f, opacity: (f.opacity as number) * trail })),
        { duration: HOP * stops.length, delay: g * 28, easing: "linear", fill: "both" },
      );
      play(star, [{ rotate: "0deg" }, { rotate: "180deg" }], { duration: HOP * stops.length, delay: g * 28 });
      later(HOP * stops.length + g * 28, () => {
        play(star, [{ opacity: trail, scale: "1" }, { opacity: 0, scale: g === 0 ? "2.6" : "0.4" }], {
          duration: g === 0 ? 520 : 160,
          easing: "ease-out",
          fill: "forwards",
        });
      });
    }
    stops.forEach(({ el }, i) => {
      later(HOP * (i + 1), () => {
        if (el === keep) {
          play(
            el,
            [
              { boxShadow: `0 0 0 0 ${GOLD}00, 0 0 0 0 ${GOLD}00` },
              { boxShadow: `0 0 0 4px ${GOLD}66, 0 0 26px 6px ${GOLD}55`, offset: 0.45 },
              { boxShadow: `0 0 0 0 ${GOLD}00, 0 0 0 0 ${GOLD}00` },
            ],
            { duration: 1400, iterations: 3, easing: "ease-in-out" },
          );
        } else {
          play(el, [{ scale: "1" }, { scale: "1.14" }, { scale: "1" }], {
            duration: 420,
            easing: "linear(0, 0.13 7%, 0.48 17%, 0.86 29%, 1.04 40%, 1.07 47%, 1.04 58%, 1 72%, 0.995 85%, 1)",
          });
        }
      });
    });
  });

  const end = () => {
    if (ended) return;
    ended = true;
    window.removeEventListener("pointerdown", end, true);
    timers.forEach((timer) => window.clearTimeout(timer));
    frames.forEach((frame) => cancelAnimationFrame(frame));
    for (const a of animations) a.cancel();
    for (const restore of restores) restore();
    layer.remove();
  };
  window.addEventListener("pointerdown", end, true);
  later(starAt + 2 * HOP + 1400 * 3 + 200, end);
  return end;
}

/**
 * The example lit word by word, silently, as the spoken highlight lights
 * what is being said (CSS Custom Highlight API; nothing where it is missing).
 */
export function sweepExample(lines: HTMLElement[], delay = 0): () => void {
  const registry = (globalThis.CSS as unknown as { highlights?: Map<string, unknown> } | undefined)?.highlights;
  const HighlightCtor = (globalThis as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
  if (!registry || !HighlightCtor) return () => {};
  const words: Range[] = [];
  for (const line of lines) {
    const nodes = textNodes(line);
    if (nodes.length !== 1) continue;
    const node = nodes[0];
    const text = node.nodeValue ?? "";
    const lang = line.closest("[lang]")?.getAttribute("lang") ?? undefined;
    const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(lang, { granularity: "word" }) : null;
    const pieces = segmenter
      ? Array.from(segmenter.segment(text)).filter((s) => s.isWordLike).map((s) => ({ start: s.index, end: s.index + s.segment.length }))
      : Array.from(text.matchAll(/\S+/g)).map((m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
    for (const piece of pieces) {
      const range = document.createRange();
      range.setStart(node, piece.start);
      range.setEnd(node, piece.end);
      words.push(range);
    }
  }
  if (!words.length) return () => {};
  const STEP = Math.max(70, Math.min(150, 1800 / words.length));
  const timers: number[] = [];
  const lit: Range[] = [];
  words.forEach((range, i) => {
    timers.push(
      window.setTimeout(() => {
        lit.push(range);
        // The marker trails: the last three words lit.
        registry.set(HIGHLIGHT, new HighlightCtor(...lit.slice(-3)));
      }, delay + i * STEP),
    );
  });
  const clear = () => {
    timers.forEach((timer) => window.clearTimeout(timer));
    registry.delete(HIGHLIGHT);
  };
  timers.push(window.setTimeout(clear, delay + words.length * STEP + 260));
  return clear;
}

/** The first letter or digit, capitalised, as a capsule wears it (lib/pet/moodEngine.ts). */
function capsuleGlyph(word: string) {
  const first = [...word.normalize("NFC").trim()].find((char) => /[\p{L}\p{N}]/u.test(char));
  return first?.toLocaleUpperCase() ?? "";
}

/**
 * Kept: the word becomes one of Home's glass capsules, tumbles from the key
 * to Yumi, clicks open and sends its letter into her eye. Drawn by the
 * capsules' own renderer on a canvas of its own, for this flight only.
 */
export async function playKeepFlight(key: HTMLElement, word: string) {
  const from = onScreen(key);
  const eye = yumiEye();
  const glyph = capsuleGlyph(word);
  if (!from || !eye || !glyph) return;
  const layer = overlay("data-lookup-keep");
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block" });
  layer.appendChild(canvas);
  let field: import("@/lib/home/capsules3d").CapsuleField | null = null;
  try {
    const { createCapsuleField } = await import("@/lib/home/capsules3d");
    field = createCapsuleField(canvas, { reducedMotion: false });
  } catch {
    field = null;
  }
  if (!field) {
    layer.remove();
    return;
  }

  const SIZE = 56;
  const FLY = 900;
  const OPEN = 620;
  const sx = from.left + from.width / 2;
  const sy = from.top + from.height / 2;
  // Comes to rest a little below and beside her eye, then opens into it.
  const ex = eye.x + (sx < eye.x ? -1 : 1) * eye.box.width * 0.42;
  const ey = eye.y + eye.box.height * 0.32;
  const lift = Math.min(220, 90 + Math.abs(sy - ey) * 0.3);
  const cx = (sx + ex) / 2 + (sx < ex ? -50 : 50);
  const cy = Math.min(sy, ey) - lift;
  const tone = Array.from(word).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % 4;
  /* The first time on this device its glass is made ready out of sight. */
  await Promise.race([field.ready, new Promise((resolve) => window.setTimeout(resolve, 4000))]);
  /* The first frame that draws glass compiles its shaders, which can hold
     the page for most of a second on a phone. Draw it once, all but
     invisible, at the key, and only then start the clock — or the capsule
     would be found already at her side. */
  field.frame([{ id: "kept", x: sx, y: sy, size: SIZE * 0.35, tone, glyph, alpha: 0.004, vx: 0, vy: 0 }], 0.016, performance.now(), { tumble: false, snap: true });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const start = performance.now();
  let previous = start;
  let lastX = sx;
  let lastY = sy;
  let openedAt: number | undefined;

  await new Promise<void>((resolve) => {
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const t = Math.min(1, (now - start) / FLY);
      // Tossed: it lifts off the key, travels, and slows into her hand.
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const x = (1 - e) ** 2 * sx + 2 * (1 - e) * e * cx + e * e * ex;
      const y = (1 - e) ** 2 * sy + 2 * (1 - e) * e * cy + e * e * ey;
      const vx = (x - lastX) / Math.max(dt, 1 / 120);
      const vy = (y - lastY) / Math.max(dt, 1 / 120);
      lastX = x;
      lastY = y;
      if (t >= 1 && openedAt === undefined) {
        openedAt = now;
        interfaceSounds.capsule();
      }
      field?.frame(
        [
          {
            id: "kept",
            x,
            y,
            // Grows out of the key in the first fifth of its flight.
            size: SIZE * Math.min(1, 0.35 + t * 3.2),
            tone,
            glyph,
            alpha: Math.min(1, t * 6),
            vx: openedAt === undefined ? vx : 0,
            vy: openedAt === undefined ? vy : 0,
            eatenAt: openedAt,
            feedTo: { x: eye.x, y: eye.y },
          },
        ],
        dt,
        now,
        { tumble: openedAt === undefined, snap: true },
      );
      if (openedAt !== undefined && now - openedAt > OPEN) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // Never left on screen, whatever the frame loop does.
    window.setTimeout(resolve, FLY + OPEN + 1500);
  });

  // She takes it: a soft ring of light where its letter went in.
  const ring = document.createElement("i");
  const size = Math.max(eye.box.width, eye.box.height) * 0.7;
  const ink = cosmic() ? ICE : GOLD;
  Object.assign(ring.style, {
    position: "absolute",
    left: `${eye.x - size / 2}px`,
    top: `${eye.y - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "50%",
    background: `radial-gradient(circle, ${ink}00 52%, ${ink}aa 60%, ${ink}00 72%)`,
    mixBlendMode: cosmic() ? "plus-lighter" : "normal",
  });
  layer.appendChild(ring);
  const pop = ring.animate?.([{ opacity: 1, scale: "0.4" }, { opacity: 0, scale: "1.5" }], {
    duration: 640,
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
    fill: "forwards",
  });
  const done = () => {
    field?.dispose();
    layer.remove();
  };
  if (pop) pop.finished.then(done, done);
  else done();
}
