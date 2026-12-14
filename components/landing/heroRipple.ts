/* =========================================================
   The title stirred like water (Chi, 2026-12-06: 摸標題起水波)

   A finger drawn across the first screen's title, or the pointer passed
   over it, sets a ripple running out from under it, and the letters ride
   it: lifted and dropped as each crest passes, pushed a little outward,
   rocking with the slope, the way things float on water, and still again
   within a second and a half. The school behind parts round the finger by
   itself (FishSchool.tsx).

   Each letter is its own box for this (an inline-block span made the first
   time the title is touched), except the title's word for "phrase", which
   changes language (heroLife.ts) and so rides the ripple whole. Every
   letter's place is worked out from when each ripple began, so it is the
   same at any frame rate. Started by heroLife, never under reduced motion.

   Every section's title below rides it too (`rippleTitle`, from
   sections/titleLife.ts; Chi, 2026-12-13: 跟最上面一模一樣). There a word
   is cut into letters only while it ripples, and joined again once still,
   so the watermark it came in as (sections/watermark.ts) finds it whole if
   the page is scrolled back.
   ========================================================= */

export type Ripple = { x: number; y: number; born: number; strength: number };

/** How fast a ripple runs, px/s, and how long it lasts, ms. */
const SPEED = 420;
const LIFE_MS = 1600;
/** How far the finger moves before it starts another ripple, px. */
const SPACING = 38;
const MOST = 5;

/**
 * Where a letter at (x, y) is pushed by the ripples at `now` (ms):
 * dx, dy (px) and a rocking angle (degrees).
 */
export function rippleAt(x: number, y: number, now: number, ripples: ReadonlyArray<Ripple>) {
  let dx = 0;
  let dy = 0;
  let turn = 0;
  for (const r of ripples) {
    const age = (now - r.born) / 1000;
    if (age < 0 || age * 1000 > LIFE_MS) continue;
    const ox = x - r.x;
    const oy = y - r.y;
    const d = Math.hypot(ox, oy) || 1;
    const u = d - age * SPEED;
    const swell = r.strength * Math.exp(-((u / 62) ** 2)) * Math.exp(-age * 1.9);
    const phase = u * 0.075;
    dy -= 9 * swell * Math.cos(phase);
    dx += (ox / d) * 4 * swell * Math.sin(phase);
    turn += (ox >= 0 ? 1 : -1) * 6 * swell * Math.sin(phase);
  }
  return { dx, dy, turn };
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/** Each unit of the title in letters, its own box each; the phrase word whole. */
function lettersOf(title: HTMLElement, units: string): HTMLElement[] {
  const items: HTMLElement[] = [];
  for (const unit of Array.from(title.querySelectorAll<HTMLElement>(units))) {
    if (unit.hasAttribute("data-title-word")) {
      items.push(unit);
      continue;
    }
    if (!unit.hasAttribute("data-ripple-split")) {
      const text = unit.textContent ?? "";
      const parts = graphemes(text);
      if (parts.length > 1) {
        unit.textContent = "";
        for (const part of parts) {
          const letter = unit.ownerDocument.createElement("span");
          letter.setAttribute("data-ripple-letter", "");
          letter.style.display = "inline-block";
          letter.textContent = part;
          unit.appendChild(letter);
        }
      }
      unit.setAttribute("data-ripple-split", "");
    }
    const letters = unit.querySelectorAll<HTMLElement>("[data-ripple-letter]");
    if (letters.length) items.push(...Array.from(letters));
    else items.push(unit);
  }
  return items;
}

export function startTitleRipple(stage: HTMLElement): () => void {
  const title = stage.querySelector<HTMLElement>("[data-journey-title]");
  if (!title) return () => {};
  return rippleTitle(title, "[data-journey-unit]");
}

/** Letters split for a ripple, and the text each unit had: joined again once still. */
function join(title: HTMLElement) {
  for (const unit of Array.from(title.querySelectorAll<HTMLElement>("[data-ripple-split]"))) {
    const letters = unit.querySelectorAll("[data-ripple-letter]");
    if (letters.length) unit.textContent = Array.from(letters, (letter) => letter.textContent ?? "").join("");
    unit.removeAttribute("data-ripple-split");
  }
}

/**
 * A title (its units by `units`) stirred like water under a finger.
 * `ready`: whether it may be stirred now; `rejoin`: cut into letters only
 * while it ripples.
 */
export function rippleTitle(title: HTMLElement, units: string, options: { ready?: () => boolean; rejoin?: boolean } = {}): () => void {
  let items: Array<{ el: HTMLElement; x: number; y: number }> = [];
  let ripples: Ripple[] = [];
  let frame = 0;
  let last: { x: number; y: number } | null = null;

  // Where each letter rests, from the title's corner (read while all are still).
  const measure = () => {
    const box = title.getBoundingClientRect();
    items = lettersOf(title, units).map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });
  };

  const still = () => {
    for (const item of items) {
      item.el.style.translate = "";
      item.el.style.rotate = "";
    }
    if (options.rejoin) {
      join(title);
      items = [];
    }
  };

  const tick = () => {
    frame = 0;
    // The ripples were begun on this clock: a frame's own time may be from
    // before the touch that began one.
    const now = performance.now();
    ripples = ripples.filter((r) => now - r.born < LIFE_MS);
    if (!ripples.length) {
      still();
      return;
    }
    for (const item of items) {
      const { dx, dy, turn } = rippleAt(item.x, item.y, now, ripples);
      item.el.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
      item.el.style.rotate = `${turn.toFixed(2)}deg`;
    }
    frame = requestAnimationFrame(tick);
  };

  const stir = (event: PointerEvent, strength: number) => {
    if (options.ready && !options.ready()) return;
    const box = title.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (last && Math.hypot(x - last.x, y - last.y) < SPACING && strength < 1) return;
    last = { x, y };
    // Letters are read where they rest: only between ripples, or when
    // the title has been made again (a change of language).
    if (!ripples.length || !items.length || items.some((item) => !item.el.isConnected)) {
      still();
      measure();
    }
    ripples.push({ x, y, born: performance.now(), strength });
    if (ripples.length > MOST) ripples.shift();
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const onDown = (event: PointerEvent) => stir(event, 1);
  const onMove = (event: PointerEvent) => stir(event, 0.7);
  const onLeave = () => {
    last = null;
  };
  title.addEventListener("pointerdown", onDown, { passive: true });
  title.addEventListener("pointermove", onMove, { passive: true });
  title.addEventListener("pointerleave", onLeave);
  // A finger drawn across the title stirs it; drawn up or down, it still
  // scrolls the page (otherwise the browser takes any move for a scroll and
  // the stroke ends at its first step).
  const touchAction = title.style.touchAction;
  title.style.touchAction = "pan-y";

  return () => {
    title.removeEventListener("pointerdown", onDown);
    title.removeEventListener("pointermove", onMove);
    title.removeEventListener("pointerleave", onLeave);
    title.style.touchAction = touchAction;
    if (frame) cancelAnimationFrame(frame);
    still();
  };
}
