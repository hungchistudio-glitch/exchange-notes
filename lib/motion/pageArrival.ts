/* =========================================================
   A page arrives in layers (Chi, 2026-10-30)

   "進入每頁時應該要有種高級感，目前很尷尬地跳出": the stage faded a whole
   page from 60% over 150ms, which barely registers, and the moment that
   actually jumped was later, when a loading outline was swapped for the
   page in one frame. Chi chose the arrival: the page's layers float up
   one after another, the first at once, all of it inside about 0.35s.

   This file only decides. Which elements are the page's layers, which may
   move and which may only fade, and when each one starts. RouteStage plays
   it.

   Two things it is careful about:

   - **Movement can break fixed elements.** Any transform-like property on
     an element, `translate` included, makes it the containing block of
     every position: fixed element inside it for as long as it is set. A
     message composer or a floating button inside a moving layer would be
     laid out against the layer, not the screen, and jump when it ended
     (the reason RouteStage never moved the whole page). So a layer that
     holds a fixed element only fades.
   - **Arriving is not waiting.** The first layer starts at once, and the
     stagger shrinks as the layers grow in number, so the last one is under
     way by about 110ms whatever the page.
   ========================================================= */

/*
 * The layers' own timing. Since the lamp (below) and the warp
 * (lib/motion/warpArrival.ts) took over the two looks' arrivals, it
 * plays only where nothing may move: a page a feature's key is landing on
 * (lib/motion/featureFlight.ts), whose layers fade in, in turn.
 */
export const ARRIVAL_MS = 260;
/** The gap between layers, at most; and when the last of them must start by. */
const STAGGER_MAX_MS = 40;
const LAST_START_MS = 110;
/** More layers than this start together with the last. */
export const MAX_LAYERS = 7;
/** Past this many descendants a layer is not inspected: it only fades. */
const INSPECTION_BUDGET = 1500;

export const ARRIVAL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

const NOT_CONTENT = new Set(["SCRIPT", "STYLE", "TEMPLATE", "LINK", "META", "NOSCRIPT"]);

function isRendered(element: Element) {
  return !NOT_CONTENT.has(element.tagName) && element.getClientRects().length > 0;
}

/**
 * The page's layers: down through the wrappers that hold one element each,
 * to the first element that holds several, whose children are the layers.
 * A page that is one block all the way down is one layer.
 */
export function arrivalLayers(stage: Element): HTMLElement[] {
  let node: Element = stage;
  for (let depth = 0; depth < 8; depth++) {
    const children = Array.from(node.children).filter(isRendered);
    if (children.length >= 2) return children as HTMLElement[];
    if (children.length === 0) break;
    node = children[0];
  }
  return node === stage ? [] : [node as HTMLElement];
}

/** Whether a layer is, or holds, a position: fixed element (see above). */
export function holdsFixed(layer: Element): boolean {
  if (getComputedStyle(layer).position === "fixed") return true;
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_ELEMENT);
  let seen = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (++seen > INSPECTION_BUDGET) return true;
    const element = node as HTMLElement;
    // In normal flow, an element has an offset parent; a fixed one does not.
    // (Nor does one not displayed, or an SVG part: those cost one more read.)
    if (element.offsetParent !== null && element.offsetParent !== undefined) continue;
    if (getComputedStyle(element).position === "fixed") return true;
  }
  return false;
}

/** When the layer at `index` of `count` starts. */
export function arrivalDelay(index: number, count: number): number {
  if (count <= 1) return 0;
  const stagger = Math.min(STAGGER_MAX_MS, LAST_START_MS / (Math.min(count, MAX_LAYERS) - 1));
  return Math.round(Math.min(index, MAX_LAYERS - 1) * stagger);
}

/** A layer below the fold is not seen arriving: it is left alone. */
export function inView(layer: Element, viewportHeight: number) {
  return layer.getBoundingClientRect().top < viewportHeight;
}

/* =========================================================
   Standard's arrival: under the lamp (Chi, 2026-11-13: 暖光灑落)

   Standard Mode is a paper room lit from above (app/tactile.css), so a
   page comes in the way light reaches a desk: a band of warm lamp light
   passes down the screen, top to foot, and each block of the page settles
   onto the paper as the light reaches its top, coming down a few pixels
   and landing. The rows inside (settings, stories, conversations) then
   slide into place one after another, as index cards do. Yumi Cosmic's
   page comes through a warp and switches on under a scan line
   (lib/motion/warpArrival.ts; it was a rising liquid until 2026-11-14);
   this is its pair, at the same pace (Chi: 和 Cosmic 一樣明顯).

   | moment                          | when                                |
   |---------------------------------|-------------------------------------|
   | the light passes, top→foot      | 0–320ms, linear (the clock below)   |
   | a block settles                 | when the light reaches its top,     |
   |                                 | over 520ms                          |
   | its rows slide in               | 100ms after their block, 35ms apart |
   |                                 | (eight at most), over 420ms each    |

   Every motion is transform or opacity, and the light is painted once and
   only moved. A block holding a fixed element only fades (above).
   ========================================================= */

/** How long the light's leading edge takes to cross the whole screen. */
export const LAMP_SWEEP_MS = 320;
export const LAMP_LAYER_MS = 520;
export const LAMP_ROW_MS = 420;
const LAMP_ROW_LAG_MS = 100;
const LAMP_ROW_STAGGER_MS = 35;
const LAMP_MAX_ROWS = 8;
/** The band of light, as a share of the screen's height. */
const LAMP_BAND = 0.26;

/**
 * When the light reaches a block whose top is at `top`: its leading edge
 * starts at the top of the screen and crosses it linearly, so a block at
 * the top settles at once and one at the foot last.
 */
export function lampDelay(top: number, viewportHeight: number) {
  if (viewportHeight <= 0) return 0;
  const reached = Math.max(0, Math.min(top, viewportHeight)) / viewportHeight;
  return Math.round(reached * LAMP_SWEEP_MS);
}

const SETTLE: Keyframe[] = [
  { opacity: 0, translate: "0 -10px" },
  { opacity: 1, translate: "0 1px", offset: 0.62 },
  { opacity: 1, translate: "0 0" },
];
const FADE_IN: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
const SLIDE_IN: Keyframe[] = [
  { opacity: 0, translate: "-14px 0" },
  { opacity: 1, translate: "0 0" },
];

/** The band of lamp light, warm and brightest at its leading edge. */
function passLight(viewportHeight: number) {
  // One light at a time: a page changed again mid-arrival takes it over.
  document
    .querySelectorAll("[data-warp], [data-scan], [data-lamp-light]")
    .forEach((element) => element.remove());
  const band = Math.round(viewportHeight * LAMP_BAND);
  const light = document.createElement("div");
  light.setAttribute("data-lamp-light", "");
  light.setAttribute("aria-hidden", "true");
  Object.assign(light.style, {
    position: "fixed",
    left: "0",
    right: "0",
    top: `${-band}px`,
    height: `${band}px`,
    zIndex: "45",
    pointerEvents: "none",
    background:
      "linear-gradient(180deg, rgba(218, 242, 254, 0) 0%, rgba(202, 237, 255, 0.22) 70%, rgba(233, 247, 254, 0.5) 94%, rgba(233, 247, 254, 0) 100%)",
  });
  document.body.appendChild(light);
  // Linear all the way, so the leading edge is where lampDelay says.
  const travel = viewportHeight + band;
  const at = (offset: number) => `translateY(${Math.round(travel * offset)}px)`;
  const pass = light.animate(
    [
      { transform: at(0), opacity: 0 },
      { transform: at(0.06), opacity: 1, offset: 0.06 },
      { transform: at(0.85), opacity: 1, offset: 0.85 },
      { transform: at(1), opacity: 0 },
    ],
    { duration: Math.round(LAMP_SWEEP_MS * (1 + LAMP_BAND)), easing: "linear", fill: "forwards" },
  );
  pass.onfinish = () => light.remove();
  // Whatever happens to the animation, the light does not outstay the page.
  window.setTimeout(() => light.remove(), LAMP_SWEEP_MS + 700);
}

/**
 * Plays Standard's arrival over the page's layers (already chosen and in
 * view; see RouteStage). `rows` names the rows that slide in after their
 * block: the same rows Cosmic slides in (ARRIVAL_ROWS).
 */
export function playLampArrival(layers: HTMLElement[], rows: string) {
  const viewportHeight = window.innerHeight;
  /* Every place is read before anything is added or set going: a read
     after the light went in, or after a block's animation began, made the
     browser restyle the new page again for it, once per block and row, in
     the frame the page first appears (2026-12-04). */
  const plan = layers.map((layer) => ({
    layer,
    fixed: holdsFixed(layer),
    delay: lampDelay(layer.getBoundingClientRect().top, viewportHeight),
    rows: Array.from(layer.querySelectorAll<HTMLElement>(rows))
      .filter((row) => row.getBoundingClientRect().top < viewportHeight)
      .slice(0, LAMP_MAX_ROWS),
  }));
  passLight(viewportHeight);
  plan.forEach(({ layer, fixed, delay, rows: inView }) => {
    layer.animate(fixed ? FADE_IN : SETTLE, {
      duration: LAMP_LAYER_MS,
      delay,
      easing: ARRIVAL_EASING,
      fill: "backwards",
    });
    inView.forEach((row, index) => {
      row.animate(SLIDE_IN, {
        duration: LAMP_ROW_MS,
        delay: delay + LAMP_ROW_LAG_MS + index * LAMP_ROW_STAGGER_MS,
        easing: ARRIVAL_EASING,
        fill: "backwards",
      });
    });
  });
}

/* =========================================================
   A title decodes (Chi, 2026-11-14: 更科幻風格, 標題解碼進場)

   As a page arrives, in either look, its title comes up as a HUD's
   does: a scramble of glyphs that resolves into the words, left to
   right, in about half a second. The title's own text never changes: it
   keeps its place and reads to a screen reader the whole time, drawn
   transparent, while an overlay above it (aria-hidden) shows the
   scramble. It runs on the screen's frames, and a timer ends it all the
   same in a hidden tab, which draws none.
   ========================================================= */

export const DECODE_MS = 560;
const DECODE_TICK_MS = 34;
/** How long a scrambled cell keeps one glyph, on average. */
const GLYPH_MS = 72;
/** The first fifth is all scramble; the rest resolves left to right. */
const DECODE_HOLD = 0.2;
/** The most one frame moves a scramble on: two frames at 60 Hz. */
const DECODE_MOST_STEP_MS = 34;
/** How long past its time a scramble may run, paused by a busy page. */
const DECODE_GRACE_MS = 1400;
/** A resolved letter's rise into place. */
const DECODE_RISE_MS = 190;
/**
 * More of them at once than this move on every other frame. A glyph stays
 * for four frames anyway, and each frame that changes one has the page lay
 * out, paint and sort its layers again: forty scrambles round Word Yumi took
 * more of a slow phone's time than she did (2026-12-31).
 */
const DECODE_CROWD = 8;
const DECODE_CROWD_BEAT_MS = 24;

/*
 * One frame loop for every scramble on the screen (Word Yumi decodes forty
 * pieces at once). Each gets the time since the frame before, which is 0 on
 * its first frame.
 */
const decodeSteps = new Set<(dt: number) => void>();
let decodeFrameId = 0;
let decodeLast = 0;
function decodeTick(now: number) {
  const dt = decodeLast ? now - decodeLast : 0;
  if (decodeSteps.size > DECODE_CROWD && decodeLast && dt < DECODE_CROWD_BEAT_MS) {
    decodeFrameId = requestAnimationFrame(decodeTick);
    return;
  }
  decodeLast = now;
  decodeFrameId = 0;
  decodeSteps.forEach((step) => step(dt));
  if (decodeSteps.size > 0) decodeFrameId = requestAnimationFrame(decodeTick);
  else decodeLast = 0;
}
function decodeTicker(step: (dt: number) => void): () => void {
  let first = true;
  /* A scramble that joins a running loop starts from its next frame, not
     from the time the loop has been running. */
  const own = (dt: number) => {
    step(first ? 0 : dt);
    first = false;
  };
  decodeSteps.add(own);
  if (!decodeFrameId) {
    decodeLast = 0;
    decodeFrameId = requestAnimationFrame(decodeTick);
  }
  return () => {
    decodeSteps.delete(own);
    if (decodeSteps.size === 0 && decodeFrameId) {
      cancelAnimationFrame(decodeFrameId);
      decodeFrameId = 0;
      decodeLast = 0;
    }
  };
}
/* Only characters every page already has a face for. The shaded blocks it
   began with (▓▒░) are in none of them: the first one drawn fetched a slice
   of a Chinese web font, and its arrival restyled the whole page in the
   middle of the scramble (the shop's sign, 2026-11-29). */
const GLYPHS = "#%&@$*+=<>/0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** What the title shows at `progress` (0–1) of its decode. */
export function decodeFrame(text: string, progress: number, random: () => number = Math.random) {
  const characters = Array.from(text);
  const resolving = Math.max(0, Math.min(1, (progress - DECODE_HOLD) / (1 - DECODE_HOLD)));
  const settled = Math.floor(characters.length * resolving);
  return characters
    .map((character, index) =>
      index < settled || /\s/.test(character)
        ? character
        : GLYPHS[Math.floor(random() * GLYPHS.length)],
    )
    .join("");
}

/**
 * Gilt lettering is a background clipped to the text, painted by an ancestor
 * (the games' and the shop's signs). That clip does not reach the scramble,
 * which sits over the text on its own, so the scramble is given the same
 * paint, clipped to its own glyphs.
 */
function clipsToText(style: CSSStyleDeclaration) {
  return `${style.backgroundClip} ${style.getPropertyValue("-webkit-background-clip")}`.includes("text");
}

function paintLike(overlay: HTMLElement, target: HTMLElement) {
  for (let painter = target.parentElement; painter; painter = painter.parentElement) {
    const style = getComputedStyle(painter);
    if (!clipsToText(style)) continue;
    overlay.style.backgroundImage = style.backgroundImage;
    overlay.style.backgroundColor = style.backgroundColor;
    overlay.style.backgroundSize = style.backgroundSize;
    overlay.style.setProperty("-webkit-background-clip", "text");
    overlay.style.backgroundClip = "text";
    overlay.style.color = "transparent";
    return;
  }
}

type DecodeOptions = {
  delayMs?: number;
  text?: string;
  /** It is not on the screen until its turn: nothing of it changes before. */
  unseen?: boolean;
};

/**
 * Decodes one title in place, once: an overlay scrambles and resolves over
 * it while the real text, kept for a screen reader, is hidden. Returns what
 * stops it early (a title that unmounts, a text that changes).
 */
export function decodeElement(
  target: HTMLElement,
  /*
   * Beyond titles (Word Yumi, 2026-11-29: 文字應該一樣要亂碼開場動畫): any
   * element can decode. `delayMs` keeps it scrambled until its turn (the
   * pieces round Word Yumi decode as the cyclone lets go of them); `text` is
   * what it settles into when its textContent is not that (a word with
   * furigana over it). Such an element is marked data-decode-host, which
   * app/hud.css hides and positions as it does a title.
   */
  options: DecodeOptions = {},
): () => void {
  const plan = planDecode(target, options);
  if (!plan) return () => undefined;
  plan.mount();
  plan.read();
  return plan.run();
}

/**
 * Many at once (Word Yumi's forty pieces): every letter of every one is
 * measured first, then every scramble put in place, then read once, then
 * run. One at a time, each scramble put in made the next one's measuring
 * lay the page out again: two hundred milliseconds as Word Yumi opened on a
 * slowed phone (2026-11-29).
 */
export function decodeElements(list: ReadonlyArray<DecodeOptions & { element: HTMLElement }>): () => void {
  const seen = new Set<HTMLElement>();
  const plans = list.flatMap(({ element, ...options }) => {
    if (seen.has(element)) return [];
    seen.add(element);
    const plan = planDecode(element, options);
    return plan ? [plan] : [];
  });
  plans.forEach((plan) => plan.mount());
  plans.forEach((plan) => plan.read());
  const stops = plans.map((plan) => plan.run());
  return () => stops.forEach((stop) => stop());
}

/*
 * One scramble in four steps, so that many can share each: what is read
 * before anything changes (planDecode itself), the overlay put in (mount),
 * what is read of it in place (read) and the letters made and run (run).
 */
function planDecode(target: HTMLElement, options: DecodeOptions) {
  if (target.hasAttribute("data-decoding")) return null;
  const text = options.text ?? target.textContent ?? "";
  if (!text.trim()) return null;
  const delay = Math.max(0, options.delayMs ?? 0);

  const overlay = document.createElement("span");
  overlay.setAttribute("data-title-decode", "");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.color = getComputedStyle(target).color;
  if (target.hasAttribute("data-title-clipped")) {
    /* Where the name paints its own gilt (the games' and the shop's signs),
       the same rule paints the scramble; it only must not be coloured over. */
    const real = target.querySelector("[data-title-real]");
    if (real && clipsToText(getComputedStyle(real))) overlay.style.color = "transparent";
    else paintLike(overlay, target);
  }

  /* Each letter's own place, measured once while the real text is still laid out. */
  const cells = measureCells(target);
  let finished = false;
  let stopTicking: () => void = () => undefined;

  const finish = () => {
    if (finished) return;
    finished = true;
    stopTicking();
    window.clearInterval(timer);
    window.clearTimeout(safety);
    overlay.remove();
    target.removeAttribute("data-decoding");
  };

  let timer = 0;
  let safety = 0;
  const mount = () => {
    if (!target.hasAttribute("data-title-text")) target.setAttribute("data-decode-host", "");
    target.setAttribute("data-decoding", "");
    target.appendChild(overlay);
  };
  /* The scramble's own paint (a gilt rule may match it) and box, in place. */
  let gilt = "none";
  let box = { width: 0, height: 0 };
  const read = () => {
    if (!cells) return;
    const paint = getComputedStyle(overlay);
    gilt = clipsToText(paint) || overlay.style.color === "transparent" ? paint.backgroundImage || "none" : "none";
    const rect = overlay.getBoundingClientRect();
    box = { width: rect.width, height: rect.height };
  };
  const run = () => {
    if (cells) {
      /*
       * The smooth scramble (Chi, 2026-11-29: 招牌跑亂碼的動畫卡卡的): one cell
       * per letter at that letter's own place, so nothing reflows while it
       * runs; glyphs change on the screen's own frames, each cell on a beat of
       * its own; a letter, as it resolves, rises into place with a soft fade.
       * Gilt is painted by each cell, continuous across the name, rather than
       * clipped by a parent (iOS does not repaint that; 2026-11-21).
       *
       * Its clock is its own frames, not the wall: it starts at the first
       * frame drawn, and a frame that comes late (the page still busy
       * arriving: a hydration, a 3D scene compiled) moves it on by one frame's
       * worth at most. A stall pauses it, then it carries on from where it
       * was, rather than jumping half its letters at once. All the scrambles
       * on a screen share one frame loop (decodeTicker).
       */
      if (gilt && gilt !== "none") overlay.style.background = "none";
      const spans = cells.map((cell) => {
        const span = document.createElement("span");
        span.setAttribute("data-decode-cell", "");
        span.style.left = `${cell.x}px`;
        span.style.top = `${cell.y}px`;
        span.style.width = `${cell.w}px`;
        span.style.height = `${cell.h}px`;
        span.style.lineHeight = `${cell.h}px`;
        if (gilt && gilt !== "none") {
          span.style.backgroundImage = gilt;
          span.style.backgroundSize = `${Math.max(1, box.width)}px ${Math.max(1, box.height)}px`;
          span.style.backgroundPosition = `${-cell.x}px ${-cell.y}px`;
          span.style.setProperty("-webkit-background-clip", "text");
          span.style.backgroundClip = "text";
          span.style.color = "transparent";
        }
        /* One text node per cell, its value swapped in place: no node made
           and dropped on every change. */
        const glyph = document.createTextNode(/\s/.test(cell.char) ? cell.char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
        span.appendChild(glyph);
        overlay.appendChild(span);
        return { span, glyph, char: cell.char, settled: /\s/.test(cell.char), next: -delay + Math.random() * GLYPH_MS, rising: -1 };
      });
      /* Where it is, in its own time: below zero while it waits its turn. */
      let elapsed = -delay;
      let rising = 0;
      stopTicking = decodeTicker((dt) => {
        if (finished || !overlay.isConnected) {
          finish();
          return;
        }
        /* Unseen, it waits by the clock on the wall, as the page's own delays do. */
        if (options.unseen && elapsed < 0) {
          elapsed += dt;
          return;
        }
        elapsed += Math.min(dt, DECODE_MOST_STEP_MS);
        if (elapsed >= DECODE_MS && rising === 0) {
          finish();
          return;
        }
        const progress = elapsed / DECODE_MS;
        // All scramble at first, resolved from the left, done a little before the end.
        const resolving = Math.max(0, Math.min(1, (progress - DECODE_HOLD) / (0.86 - DECODE_HOLD)));
        const settled = Math.floor(spans.length * resolving);
        rising = 0;
        spans.forEach((cell, index) => {
          if (cell.settled) {
            /* A letter rises into place as it resolves, with a soft fade: drawn
               here rather than as an animation of its own, which would give
               every letter a compositor layer of its own for a fifth of a second. */
            if (cell.rising < 0) return;
            const t = Math.min(1, (elapsed - cell.rising) / DECODE_RISE_MS);
            if (t >= 1) {
              cell.rising = -1;
              cell.span.style.opacity = "";
              cell.span.style.transform = "";
              return;
            }
            rising += 1;
            const eased = 1 - (1 - t) ** 4;
            cell.span.style.opacity = (0.35 + 0.65 * eased).toFixed(3);
            cell.span.style.transform = `translateY(${(0.14 * (1 - eased)).toFixed(3)}em)`;
            return;
          }
          if (index < settled) {
            cell.settled = true;
            cell.glyph.nodeValue = cell.char;
            cell.rising = elapsed;
            cell.span.style.opacity = "0.35";
            cell.span.style.transform = "translateY(0.14em)";
            rising += 1;
            return;
          }
          if (elapsed >= cell.next) {
            cell.glyph.nodeValue = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
            /* Waiting its turn, it only shimmers, a third as often: Word Yumi
               holds forty of them at once while the cyclone turns. */
            cell.next = elapsed + GLYPH_MS * (elapsed < 0 ? 3 : 1) * (0.7 + Math.random() * 0.6);
          }
        });
      });
    } else {
      // No layout to measure (a hidden element, a test): the plain scramble, on a timer.
      const started = performance.now() + delay;
      overlay.textContent = decodeFrame(text, 0);
      timer = window.setInterval(() => {
        const progress = (performance.now() - started) / DECODE_MS;
        if (progress >= 1 || !overlay.isConnected) finish();
        else overlay.textContent = decodeFrame(text, Math.max(0, progress));
      }, DECODE_TICK_MS);
    }
    /* It ends whatever the frames do (a hidden tab draws none): never left
       hidden. With room for the pauses a busy page gives it. */
    safety = window.setTimeout(finish, delay + DECODE_MS + (cells ? DECODE_GRACE_MS : 0));
    return finish;
  };
  return { mount, read, run };
}

/**
 * Where each letter of `target` is, relative to it: one cell per grapheme
 * of its laid-out text (furigana and an earlier scramble left out). Null
 * when there is nothing laid out to measure.
 */
function measureCells(target: HTMLElement): Array<{ char: string; x: number; y: number; w: number; h: number }> | null {
  if (typeof document.createRange !== "function") return null;
  const origin = target.getClientRects()[0];
  if (!origin || origin.width === 0) return null;
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") return null;
  const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const cells: Array<{ char: string; x: number; y: number; w: number; h: number }> = [];
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent?.closest("[data-title-decode], rt, rp")) continue;
    const value = node.nodeValue ?? "";
    const parts = segmenter
      ? Array.from(segmenter.segment(value), (part) => ({ char: part.segment, at: part.index }))
      : Array.from(value).reduce<Array<{ char: string; at: number }>>((all, char) => {
          const at = all.length ? all[all.length - 1].at + all[all.length - 1].char.length : 0;
          all.push({ char, at });
          return all;
        }, []);
    for (const part of parts) {
      range.setStart(node, part.at);
      range.setEnd(node, part.at + part.char.length);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      cells.push({ char: part.char, x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height });
    }
    // A long text is decoded whole by the plain scramble; cells are for what reads at a glance.
    if (cells.length > 160) return null;
  }
  return cells.length > 0 ? cells : null;
}

/** Decodes the first title (`[data-title-text]`) under `root`, once. */
export function decodeTitle(root: ParentNode) {
  const target = root.querySelector<HTMLElement>("[data-title-text]");
  if (target) decodeElement(target);
}
